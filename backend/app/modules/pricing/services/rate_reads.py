"""A shared numeric rate map with private metadata for explicit publication checks."""
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import and_, or_, select

from app.modules.pricing.models.gold import GoldPurity

from app.modules.catalog.models.catalog import GoldRate


class RateBook(dict[str, Decimal]):
    def __init__(self, rows):
        self.details = {row.karat: row for row in rows if row.basis == "selling"}
        super().__init__((key, row.rate) for key, row in self.details.items())


def usable_rate():
    return and_(
        GoldRate.basis == "selling",
        GoldRate.karat.in_(select(GoldPurity.karat).where(GoldPurity.is_active.is_(True))),
        or_(GoldRate.expires_at.is_(None), GoldRate.expires_at > datetime.now(timezone.utc)),
    )


async def load_rates(session):
    return RateBook((await session.scalars(select(GoldRate).where(usable_rate()))).all())
