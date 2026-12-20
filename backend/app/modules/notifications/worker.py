"""One scheduled batch or a read-only, redacted inspection of delivery history."""
import argparse
import asyncio
from collections import Counter
import json
from uuid import UUID

import httpx
from sqlalchemy import func, select

from app.core.config import get_settings
from app.core.event_loop import new_event_loop
from app.db.session import get_session_factory
from app.modules.notifications.models import OrderEmail
from app.modules.notifications.services.delivery import mailbox, process_one


async def inspect(factory, order_id):
    async with factory() as db:
        counts = await db.execute(select(OrderEmail.state, func.count()).group_by(OrderEmail.state))
        print(json.dumps(dict(counts.all())))
        query = select(OrderEmail).order_by(OrderEmail.created_at.desc())
        if order_id:
            query = query.where(OrderEmail.order_id == str(order_id))
        else:
            query = query.where(OrderEmail.state.in_(("failed", "review"))).limit(50)
        for row in await db.scalars(query):
            print(json.dumps({"id": row.id, "order_id": row.order_id, "event": row.event, "state": row.state,
                              "provider_id": row.provider_id, "due_at": row.due_at.isoformat(), "history": row.history}))


async def run(args):
    if args.command == "status":
        return await inspect(get_session_factory(), args.order)
    settings = get_settings()
    if not settings.order_email_enabled:
        raise SystemExit("Order email is disabled.")
    if not (settings.resend_api_key and mailbox(settings.order_email_from) and mailbox(settings.order_email_admin)):
        raise SystemExit("Configure the sender, administrator mailbox and Resend credential first.")
    counts = Counter()
    async with httpx.AsyncClient(timeout=8, trust_env=False) as client:
        for _ in range(args.limit):
            state = await process_one(get_session_factory(), client, settings)
            if state is None:
                break
            counts[state] += 1
            if state in ("failed", "retry", "lease_lost"):
                break
            await asyncio.sleep(1)
    print(json.dumps(counts))
    if any(counts[key] for key in ("failed", "review", "lease_lost", "retry")):
        raise SystemExit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("status").add_argument("--order", type=UUID)
    commands.add_parser("send").add_argument("--limit", type=int, choices=range(1, 51), default=10)
    try:
        asyncio.run(run(parser.parse_args()), loop_factory=new_event_loop)
    except Exception as error:
        raise SystemExit(f"Order email worker failed ({type(error).__name__}). Check the delivery history.") from None
