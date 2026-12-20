"""Network access only from the opt-in scheduled command."""
import asyncio
import json
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP

import httpx

from app.modules.pricing.models.market import MarketObservation

GOLD_URL = "https://api.gold-api.com/price/XAU"
FX_URL = "https://open.er-api.com/v6/latest/USD"
GRAMS_PER_TROY_OUNCE = Decimal("31.1034768")


def reference_rate(sample, karat):
    metal = sample.usd_per_ounce * sample.ngn_per_usd / GRAMS_PER_TROY_OUNCE
    return (metal * int(karat[:-1]) / 24).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def number(value):
    if type(value) not in (int, Decimal):
        raise ValueError("Expected a numeric price.")
    amount = Decimal(value)
    if not amount.is_finite() or not 1 <= amount <= 1000000 or amount.as_tuple().exponent < -12:
        raise ValueError("Unexpected market value.")
    return amount


def parse(gold, fx, now):
    if gold["symbol"] != "XAU" or gold.get("currency", "USD") != "USD":
        raise ValueError("Unexpected gold source.")
    if fx["result"] != "success" or fx["base_code"] != "USD" or type(fx["time_last_update_unix"]) is not int:
        raise ValueError("Unexpected currency source.")
    gold_at = datetime.fromisoformat(gold["updatedAt"])
    fx_at = datetime.fromtimestamp(fx["time_last_update_unix"], timezone.utc)
    if not gold_at.tzinfo or max(gold_at, fx_at) > now:
        raise ValueError("Invalid observation time.")
    expiry = min(gold_at + timedelta(hours=24), fx_at + timedelta(hours=36))
    if expiry <= now:
        raise ValueError("Market observation expired.")
    return MarketObservation(usd_per_ounce=number(gold["price"]), ngn_per_usd=number(fx["rates"]["NGN"]),
                             gold_at=gold_at, fx_at=fx_at, expires_at=expiry)


async def fetch(client):
    async def read(url):
        async with client.stream("GET", url) as response:
            response.raise_for_status()
            data = bytearray()
            async for chunk in response.aiter_bytes():
                if len(data) + len(chunk) > 65536:
                    raise ValueError("Unexpected response size.")
                data.extend(chunk)
            return json.loads(data, parse_float=Decimal)

    async with asyncio.timeout(15):
        return parse(await read(GOLD_URL), await read(FX_URL), datetime.now(timezone.utc))
