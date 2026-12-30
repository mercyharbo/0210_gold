import pytest
from sqlalchemy import event

from app.main import app
from app.modules.catalog.models.catalog import Category
from app.modules.catalog.schemas.public_category import PublicCategory
from app.modules.catalog.services.public_categories import public_categories
from app.modules.media.models.media import Media, MediaLink
from gold_harness import CATEGORY, fixture


def test_public_category_documentation():
    operation = app.openapi()["paths"]["/v1/catalog/categories"]["get"]
    example = operation["responses"]["200"]["content"]["application/json"]["example"]
    assert example["message"] == "Categories retrieved successfully."
    assert PublicCategory.model_validate(example["data"][0]).product_count == 3


@pytest.mark.asyncio
async def test_category_order_counts_and_batched_cover_reads(monkeypatch):
    engine, db, session, product = fixture()
    monkeypatch.setattr("app.modules.catalog.services.public_categories.public_url", lambda key: "https://example.org/" + key)
    try:
        product.status = "archived"
        db.get(Category, CATEGORY).sort_order = 2
        db.add_all(Category(name=name, slug=name.lower(), category_type="Gold") for name in ("Rings", "Anklets"))
        image = Media(object_key="cover.png", kind="category", content_type="image/png", size=1,
                      owner_id="fixture-admin", complete=True)
        db.add(image)
        db.flush()
        db.add(MediaLink(category_id=CATEGORY, media_id=image.id, alt="Gold bracelet", position=0))
        db.commit()
        queries = []
        event.listen(engine, "before_cursor_execute", lambda *args: queries.append(args[2]))
        rows = await public_categories(session)
        assert len(queries) == 2
        assert [row.name for row in rows] == ["Anklets", "Rings", "Gold"]
        assert all(row.product_count == 0 for row in rows)
        assert rows[-1].images[0].alt == "Gold bracelet"
        selected = await public_categories(session, "gold")
        assert selected[-1].filter_options.gold_karats == []
        assert all(row.filter_options is None for row in await public_categories(session, "missing"))
    finally:
        db.close()
        engine.dispose()
