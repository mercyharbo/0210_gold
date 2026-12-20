from decimal import Decimal

import pytest
from app.modules.catalog.models.catalog import Category, Product
from app.modules.media.models.media import Media, MediaLink
from app.modules.catalog.schemas.catalog_filters import ProductFilters
from app.modules.catalog.services.catalog_page import product_page
from gold_harness import fixture, CATEGORY


@pytest.mark.asyncio
async def test_home_necklaces_and_other_features_are_disjoint_before_pagination(monkeypatch):
    monkeypatch.setattr("app.modules.catalog.services.catalog_page.public_url", lambda key: "https://storage.example.com/" + key)
    engine, db, session, original = fixture()
    try:
        original.status = "draft"
        category = db.get(Category, CATEGORY)
        category.name, category.slug = "Necklaces", "necklaces"
        other = Category(name="Watches", slug="watches", category_type="Accessories", is_active=True)
        hidden = Category(name="Hidden", slug="hidden", category_type="Gold", is_active=False)
        db.add_all([other, hidden])
        media = Media(object_key="fixture.png", kind="product", content_type="image/png", size=1,
                      owner_id="fixture-admin", complete=True)
        db.add(media)
        db.flush()
        for index in range(11):
            parent = category if index < 6 else other if index < 10 else hidden
            product = Product(name=f"Featured {index}", slug=f"featured-{index}", category_id=parent.id,
                price=Decimal(1000), stock=1, status="active", description="Selection fixture",
                pricing_type="fixed", label="featured", is_gold_karat_priced=False)
            db.add(product)
            db.flush()
            db.add(MediaLink(media_id=media.id, product_id=product.id, alt="Fixture", position=0))
        db.commit()
        necklaces = await product_page(session, filters=ProductFilters(
            category="necklaces", label="featured", page_size=4))
        featured = await product_page(session, filters=ProductFilters(
            exclude_category="necklaces", label="featured", page_size=4))
        assert necklaces["total"] == 6 and len(necklaces["items"]) == 4
        assert featured["total"] == 4 and len(featured["items"]) == 4
        assert all(item.category["slug"] == "necklaces" for item in necklaces["items"])
        assert all(item.category["slug"] == "watches" for item in featured["items"])
        assert not {item.id for item in necklaces["items"]} & {item.id for item in featured["items"]}
        same = await product_page(session, filters=ProductFilters(
            category="necklaces", exclude_category="necklaces", label="featured"))
        assert same["total"] == 0 and same["items"] == []
        unknown = await product_page(session, filters=ProductFilters(exclude_category="missing", label="featured"))
        assert unknown["total"] == 10
    finally:
        db.close()
        engine.dispose()
