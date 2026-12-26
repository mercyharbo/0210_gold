"""Isolated administrator product reads with inventory and ordered summaries."""
from datetime import timedelta
from decimal import Decimal

import pytest
from sqlalchemy import event

from app.modules.catalog.models.catalog import Category, Product
from app.modules.catalog.models.content import RelatedProduct
from app.modules.catalog.models.variant import Variant
from app.modules.catalog.services.admin_detail import admin_product_detail
from app.modules.catalog.services.catalog import output
from app.modules.orders.models.commerce import Reservation
from app.modules.media.models.media import Media, MediaLink
from gold_harness import CATEGORY, FIRST, NOW, PRODUCT, fixture


@pytest.fixture
def catalog(monkeypatch):
    engine, db, session, product = fixture()
    image = Media(object_key="example.jpg", owner_id="fixture", kind="products",
                  content_type="image/jpeg", size=100, complete=True)
    db.add(image)
    db.flush()
    db.add(MediaLink(product_id=PRODUCT, media_id=image.id, alt="Bracelet"))
    db.commit()
    for module in ("catalog", "catalog_page"):
        monkeypatch.setattr(f"app.modules.catalog.services.{module}.public_url", lambda key: f"https://example.com/{key}")
    try:
        yield db, session, product
    finally:
        db.close()
        engine.dispose()


def fixed(db, index):
    row = Product(name=f"Item {index}", slug=f"item-{index}", category_id=CATEGORY, status="draft",
                  pricing_type="fixed", description="Example", stock=6, price=Decimal(5000))
    db.add(row)
    db.flush()
    return row


@pytest.mark.asyncio
async def test_admin_inventory_excludes_only_current_holds(catalog):
    db, session, gold = catalog
    item = fixed(db, 1)
    for index, (status, minutes) in enumerate([("held", 20), ("held", -5), ("released", 30)]):
        db.add(Reservation(order_id=str(index), product_id=item.id, quantity=2,
                           status=status, expires_at=NOW + timedelta(minutes=minutes)))
    db.add(Reservation(order_id="gold", product_id=PRODUCT, gold_option_id=FIRST,
                       quantity=1, status="held", expires_at=NOW + timedelta(minutes=20)))
    db.commit()
    detail = await admin_product_detail(session, item.id)
    assert detail.stock == 6 and detail.available_stock == 4 and not detail.storefront_visible
    detail = await admin_product_detail(session, PRODUCT)
    assert detail.stock == 4 and detail.available_stock == 3 and detail.storefront_visible
    gold.availability_mode, gold.supplier_available = "supplier", True
    db.get(Category, CATEGORY).is_active = False
    db.commit()
    supplier = await admin_product_detail(session, PRODUCT)
    assert not supplier.storefront_visible and supplier.available_stock is None and supplier.supplier_available


@pytest.mark.asyncio
async def test_variant_availability_and_display_price_use_unreserved_rows(catalog):
    db, session, _ = catalog
    item = fixed(db, 2)
    item.variant_revision = 1
    for index, size in enumerate(["s", "m"]):
        db.add(Variant(id=f"00000000-0000-4000-8000-00000000000{index}", product_id=item.id,
                       sku=f"0210-TS-0001-0{index}", size=size, color="", price=5000 + index * 1000,
                       stock=3, image_ids=[], is_active=True))
    db.add(Reservation(order_id="small", product_id=item.id, variant_id="00000000-0000-4000-8000-000000000000",
                       quantity=3, status="held", expires_at=NOW + timedelta(minutes=20)))
    db.commit()
    detail = await admin_product_detail(session, item.id)
    assert detail.available_stock == 3 and detail.display_price.amount == 6000
    assert [row.available for row in detail.variants] == [False, True]


@pytest.mark.asyncio
async def test_related_products_are_batched_ordered_and_admin_only(catalog):
    db, session, product = catalog
    rows = [fixed(db, index) for index in range(12)]
    links = [RelatedProduct(product_id=PRODUCT, related_product_id=row.id, position=index)
             for index, row in enumerate(reversed(rows))]
    db.add(links[0])
    db.commit()
    reads = []

    @event.listens_for(db.get_bind(), "before_cursor_execute")
    def count(_connection, _cursor, statement, *_args):
        if statement.startswith("SELECT"):
            reads.append(statement)

    await admin_product_detail(session, PRODUCT)
    baseline = len(reads)
    db.add_all(links[1:])
    db.commit()
    reads.clear()
    detail = await admin_product_detail(session, PRODUCT)
    assert len(reads) <= baseline
    assert [row.id for row in detail.related_products] == [row.id for row in reversed(rows)]
    assert all(row.status == "draft" and row.display_price.amount == 5000 for row in detail.related_products)
    public = await output(session, "products", product)
    assert public.related_product_ids == [] and "related_products" not in public.model_dump()
