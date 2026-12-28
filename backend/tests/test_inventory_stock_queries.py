"""Exercise the inventory read model against a disposable SQLite catalogue."""
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, event

from app.modules.catalog.models.catalog import Category, GoldOption, Product
from app.modules.catalog.models.variant import Variant
from app.modules.inventory.schemas.stock import InventoryFilters
from app.modules.inventory.services import stock
from app.modules.orders.models.commerce import Reservation
from gold_harness import Adapter

NOW = datetime(2026, 12, 3, 12, tzinfo=timezone.utc)


def seed(db):
    gold, fashion = str(uuid4()), str(uuid4())
    for identifier, name in [(gold, "Gold"), (fashion, "Fashion")]:
        db.execute(Category.__table__.insert().values(
            id=identifier, name=name, slug=name.lower(), category_type=name,
        ))

    def product(name, sku, count, category=gold, status="active", **fields):
        identifier = str(uuid4())
        db.execute(Product.__table__.insert().values(
            id=identifier, name=name, slug=name.lower(), sku=sku, stock=count, category_id=category,
            status=status, description="Fixture", pricing_type="fixed", price=100, **fields,
        ))
        return identifier

    def reserve(identifier, quantity, minutes=10, status="held", **fields):
        db.execute(Reservation.__table__.insert().values(
            product_id=identifier, order_id=str(uuid4()), quantity=quantity, status=status,
            expires_at=NOW + timedelta(minutes=minutes), **fields,
        ))

    pendant = product("Pendant", "0210-PD-0001", 8)
    reserve(pendant, 2)
    reserve(pendant, 1, minutes=0)
    reserve(pendant, 1, minutes=-1)
    reserve(pendant, 1, status="released")
    reserve(pendant, 1, status="consumed")
    reserve(product("Ring", "0210-RG-0001", 2), 2)

    bracelet = product("Bracelet", "0210-BR-0001", 8, status="draft", uses_gold_options=True,
                       is_gold_karat_priced=True)
    for karat, count, active in [("18k", 7, True), ("22k", 1, True), ("24k", 64, False)]:
        option_id = str(uuid4())
        db.execute(GoldOption.__table__.insert().values(
            id=option_id, product_id=bracelet, karat=karat, stock=count,
            weight_grams=1, max_weight_grams=50, is_active=active,
        ))
        if karat == "18k":
            reserve(bracelet, 1, gold_option_id=option_id)
            reserve(bracelet, 2, gold_option_id=option_id)

    shirt = product("Shirt", "0210-TS-0001", 5, category=fashion, variant_revision=1)
    for index, (size, count, active) in enumerate([("s", 3, True), ("m", 2, True), ("l", 80, False)], 1):
        variant_id = str(uuid4())
        db.execute(Variant.__table__.insert().values(
            id=variant_id, product_id=shirt, sku=f"0210-TS-0001-0{index}", size=size, color="black",
            price=100, stock=count, image_ids=[], is_active=active,
        ))
        if size == "s":
            reserve(shirt, 3, variant_id=variant_id)

    necklace = product("Necklace", "0210-NC-0001", 90, availability_mode="supplier",
                       supplier_available=True, uses_gold_options=True, is_gold_karat_priced=True)
    option_id = str(uuid4())
    db.execute(GoldOption.__table__.insert().values(
        id=option_id, product_id=necklace, karat="22k", weight_grams=2.5, stock=90,
    ))
    reserve(necklace, 4, availability_mode="supplier", gold_option_id=option_id)
    product("Anklet", None, 0, availability_mode="supplier", supplier_available=False)


@pytest.fixture
def inventory(monkeypatch):
    monkeypatch.setattr(stock, "now", lambda: NOW)
    engine = create_engine("sqlite://")
    for model in (Category, Product, GoldOption, Variant, Reservation):
        model.__table__.create(engine)
    with engine.begin() as db:
        seed(db)
        reads = []

        @event.listens_for(db, "before_execute")
        def require_read_only(connection, clause, multiparams, params, execution_options):
            assert clause.is_select
            reads.append(clause)

        async def load(**filters):
            reads.clear()
            return await stock.inventory_stock(Adapter(db), InventoryFilters(**filters))

        yield load, reads
    engine.dispose()


def counts(row):
    return row.physical, row.reserved, row.available


async def test_summary_includes_drafts_and_counts_only_live_owned_holds_once(inventory):
    load, reads = inventory
    page = await load()
    products = {item.name: item for item in page.items}
    assert page.as_of == NOW
    assert page.total == len(products) == 6
    assert counts(page.summary) == (23, 10, 13)
    assert page.summary.supplier_products == 2
    assert page.summary.low_stock_products == 2
    assert page.summary.out_of_stock_products == 1
    assert counts(products["Pendant"]) == (8, 2, 6)
    assert counts(products["Ring"]) == (2, 2, 0)
    assert counts(products["Bracelet"]) == (8, 3, 5)
    assert counts(products["Shirt"]) == (5, 3, 2)
    assert products["Bracelet"].status == "draft"
    assert products["Pendant"].options == []
    assert len(reads) == 2  # One stock snapshot plus category choices, regardless of option count.


async def test_gold_ranges_share_one_pool_per_karat_and_retired_options_are_hidden(inventory):
    load, _ = inventory
    bracelet, = (await load(q="  br-0001  ")).items
    assert len(bracelet.options) == 2
    options = {row.karat: row for row in bracelet.options}
    assert counts(options["18k"]) == (7, 3, 4)
    assert counts(options["22k"]) == (1, 0, 1)
    assert (options["18k"].weight_grams, options["18k"].max_weight_grams) == (1, 50)


async def test_variant_sku_search_finds_whole_product_and_only_active_siblings(inventory):
    load, _ = inventory
    shirt, = (await load(q="ts-0001-01", category="fashion")).items
    options = {row.sku: row for row in shirt.options}
    assert set(options) == {"0210-TS-0001-01", "0210-TS-0001-02"}
    small = options["0210-TS-0001-01"]
    assert (small.size, small.color) == ("s", "black")
    assert counts(small) == (3, 3, 0)
    assert counts(options["0210-TS-0001-02"]) == (2, 0, 2)
    assert (await load(q="ts-0001-03")).total == 0
    assert (await load(q="ts-0001-01", category="gold")).total == 0
    assert (await load(q="%")).total == 0


async def test_supplier_flags_replace_counts_even_with_stored_stock_and_pending_holds(inventory):
    load, _ = inventory
    page = await load(availability_mode="supplier")
    assert page.total == page.summary.supplier_products == 2
    assert counts(page.summary) == (0, 0, 0)
    for item in page.items:
        assert item.availability_mode == "supplier"
        assert counts(item) == (None, None, None)
    necklace, = (await load(availability="supplier_available")).items
    option, = necklace.options
    assert option.weight_grams == 2.5 and option.max_weight_grams is None
    assert counts(option) == (None, None, None)
    anklet, = (await load(availability="supplier_unavailable")).items
    assert anklet.name == "Anklet" and anklet.sku is None


async def test_filters_precede_pagination_and_totals_do_not_shrink_to_page_size(inventory):
    load, _ = inventory
    pages = [await load(availability="low_stock", page=number, page_size=1) for number in (1, 2, 3)]
    assert [item.name for page in pages for item in page.items] == ["Bracelet", "Shirt"]
    for number, page in enumerate(pages, 1):
        assert (page.page, page.page_size, page.total) == (number, 1, 2)
        assert counts(page.summary) == (13, 6, 7)
        assert page.summary.low_stock_products == 2
    assert pages[-1].items == []
    pendant, = (await load(availability="in_stock")).items
    assert pendant.name == "Pendant"
    ring, = (await load(availability="out_of_stock")).items
    assert ring.name == "Ring"
    assert (await load(q="PEND", category="gold", availability_mode="owned_stock")).total == 1
    empty = await load(availability_mode="supplier", availability="low_stock")
    assert empty.total == 0 and counts(empty.summary) == (0, 0, 0)
    assert {category.slug for category in empty.categories} == {"gold", "fashion"}
