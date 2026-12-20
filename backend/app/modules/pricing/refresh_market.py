"""Run from a single scheduler. Each invocation stages references only."""
import asyncio
from datetime import datetime, timezone

import httpx

from app.core.config import get_settings
from app.core.event_loop import new_event_loop
from app.db.session import get_session_factory
from app.modules.orders.services.commerce_common import advisory
from app.modules.pricing.services.market import latest
from app.modules.pricing.services.market_feed import fetch


async def stage(session, sample):
    await advisory(session, "catalog:gold-pricing")
    previous = await latest(session)
    if sample.expires_at <= datetime.now(timezone.utc):
        raise ValueError("Expired observation.")
    if previous:
        if sample.gold_at < previous.gold_at or sample.fx_at < previous.fx_at:
            raise ValueError("Provider timestamp regressed.")
        if ((sample.gold_at == previous.gold_at and sample.usd_per_ounce != previous.usd_per_ounce)
                or (sample.fx_at == previous.fx_at and sample.ngn_per_usd != previous.ngn_per_usd)):
            raise ValueError("Conflicting observation.")
        if sample.gold_at == previous.gold_at and sample.fx_at == previous.fx_at:
            return False
    session.add(sample)
    await session.commit()
    return True


async def main():
    if not get_settings().gold_market_enabled:
        raise SystemExit("Gold market refresh is disabled.")
    async with httpx.AsyncClient(timeout=5, trust_env=False) as client:
        sample = await fetch(client)
    async with get_session_factory()() as session:
        changed = await stage(session, sample)
    print("Gold reference ready for review." if changed else "No newer reference.")


if __name__ == "__main__":
    try:
        asyncio.run(main(), loop_factory=new_event_loop)
    except Exception as error:
        raise SystemExit(f"Gold refresh failed ({type(error).__name__}). Check provider and database health.") from None
