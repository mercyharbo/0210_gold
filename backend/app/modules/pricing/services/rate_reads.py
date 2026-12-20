"""A shared numeric rate map with private metadata for explicit publication checks."""
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import or_, select

from app.modules.catalog.models.catalog import GoldRate


class RateBook(dict[str, Decimal]):
    def __init__(self, rows):
        super().__init__((row.karat, row.rate) for row in rows)
        self.details = {row.karat: row for row in rows}


def usable_rate():
    return or_(GoldRate.expires_at.is_(None), GoldRate.expires_at > datetime.now(timezone.utc))


async def load_rates(session):
    return RateBook((await session.scalars(select(GoldRate).where(usable_rate()))).all())
