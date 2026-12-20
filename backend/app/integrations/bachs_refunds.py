"""Sandbox-only REST endpoints missing from the pinned Bachs SDK."""
import re

import httpx

from app.integrations.bachs_provider import configured
from app.modules.orders.services.commerce_common import reject


async def request(path, payload=None):
    key = configured().bachs_api_key
    try:
        async with httpx.AsyncClient(base_url="https://sandbox-api.bachs.io/v1/", timeout=12,
                                     headers={"Authorization": f"Bearer {key}"}) as client:
            response = await (client.post(path, json=payload) if payload else client.get(path))
            response.raise_for_status()
            result = response.json()
            if isinstance(result, dict):
                return result
    except (httpx.HTTPError, ValueError):
        pass
    reject("REFUND_PROVIDER_UNAVAILABLE", "Bachs could not verify the refund operation. Check its status before retrying.", 503)


async def payment(charge):
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,200}", charge):
        reject("REFUND_PAYMENT_MISMATCH", "The original payment could not be verified.")
    return await request(f"payments/{charge}")


async def submit(charge, reference):
    return await request("refunds", {"charge_id": charge, "reference": reference,
                                    "idempotency_key": reference, "reason": "Order declined"})


async def retrieve(identifier):
    if not re.fullmatch(r"rfnd_[A-Za-z0-9_-]{1,195}", identifier):
        reject("INVALID_REFUND_ID", "The refund identifier is invalid.", 400)
    return await request(f"refunds/{identifier}")
