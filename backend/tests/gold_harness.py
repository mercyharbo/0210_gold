from datetime import datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.db.base import Base
from app.modules.catalog.models.catalog import Category, Product, ProductOption, GoldOption, GoldRate
from app.modules.orders.models.commerce import Reservation
from app.modules.pricing.models.gold import GoldPurity

PRODUCT = "00000000-0000-4000-8000-000000000001"
FIRST = "00000000-0000-4000-8000-000000000002"
SECOND = "00000000-0000-4000-8000-000000000003"
CATEGORY = "00000000-0000-4000-8000-000000000004"


def fixture_now():
    """Anchor expiring fixtures at creation, even after a suspended test run."""
    return datetime.now(timezone.utc)


NOW = fixture_now()


class Adapter:
    def __init__(self, db):
        self.db = db

    async def scalars(self, query):
        rows = self.db.scalars(query).all()
        # SQLite drops timezone information; production PostgreSQL TIMESTAMPTZ does not.
        for row in rows:
            if isinstance(row, GoldRate) and row.observed_at and row.observed_at.tzinfo is None:
                row.observed_at = row.observed_at.replace(tzinfo=timezone.utc)
            if isinstance(row, (Reservation, GoldRate)) and row.expires_at and row.expires_at.tzinfo is None:
                row.expires_at = row.expires_at.replace(tzinfo=timezone.utc)
        return SimpleNamespace(all=lambda: rows)

    async def scalar(self, query):
        row = self.db.scalar(query)
        if getattr(row, "expires_at", None) is not None and row.expires_at.tzinfo is None:
            row.expires_at = row.expires_at.replace(tzinfo=timezone.utc)
        return row

    async def execute(self, query):
        return self.db.execute(query)

    async def get(self, model, identifier, **kwargs):
        return self.db.get(model, identifier, **kwargs)

    def add(self, value):
        self.db.add(value)

    async def commit(self):
        self.db.commit()

    async def flush(self):
        self.db.flush()

    async def refresh(self, value):
        self.db.refresh(value)

    async def rollback(self):
        self.db.rollback()


def fixture():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    db = Session(engine, expire_on_commit=False)
    db.add_all(GoldPurity(karat=karat, is_active=True) for karat in ("18k", "22k", "24k"))
    db.add(Category(id=CATEGORY, name="Gold", slug="gold", category_type="Gold", is_active=True))
    product = Product(id=PRODUCT, name="Bracelet", slug="bracelet", category_id=CATEGORY, pricing_type="starting_from",
        is_gold_karat_priced=True, uses_gold_options=True, stock=4, status="active", description="Saved description",
        making_charge=Decimal(0))
    db.add(product)
    db.add_all([GoldOption(id=FIRST, product_id=PRODUCT, karat="18k", weight_grams=Decimal("2"), stock=3),
        GoldOption(id=SECOND, product_id=PRODUCT, karat="22k", weight_grams=Decimal("3.5"), stock=1),
        GoldRate(basis="selling", karat="18k", rate=Decimal("140000")), GoldRate(basis="selling", karat="22k", rate=Decimal("160000")),
        ProductOption(product_id=PRODUCT, kind="gold_karats", value="18k", position=0),
        ProductOption(product_id=PRODUCT, kind="gold_karats", value="22k", position=1)])
    db.commit()
    return engine, db, Adapter(db), product


def unpaid_order():
    return SimpleNamespace(id="fixture-order", status="awaiting_payment", expires_at=fixture_now() + timedelta(minutes=30))
