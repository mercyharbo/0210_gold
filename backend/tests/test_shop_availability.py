from datetime import timedelta

from app.modules.catalog.schemas.catalog_filters import ProductFilters
from app.modules.catalog.services.catalog_filters import product_query
from app.modules.orders.models.commerce import Reservation
from gold_harness import fixture, fixture_now, SECOND


def test_gold_filter_checks_remaining_pieces_per_karat():
    engine, db, _, product = fixture()

    def matches(karat, in_stock=True):
        filters = ProductFilters(gold_karat=karat, in_stock=in_stock)
        return db.scalar(product_query(filters)) is not None

    try:
        hold = Reservation(order_id="fixture", product_id=product.id, gold_option_id=SECOND,
                           quantity=1, expires_at=fixture_now() + timedelta(hours=1))
        db.add(hold)
        db.flush()
        assert matches("18k") and not matches("22k")
        assert matches("22k", False) and not matches("18k", False)
        hold.expires_at = fixture_now() - timedelta(hours=1)
        assert matches("22k")
        product.availability_mode = "supplier"
        product.supplier_available = False
        assert not matches("22k")
        product.supplier_available = True
        assert matches("22k") and not matches("24k")
    finally:
        db.close()
        engine.dispose()
