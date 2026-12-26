"""Isolated persistence checks; no configured database or provider requests."""
from decimal import Decimal
from unittest.mock import AsyncMock

import pytest
from pydantic import ValidationError

from app.core.errors import AppError
from app.modules.catalog.models.catalog import Category, Product
from app.modules.catalog.models.content import ProductGuide, RelatedProduct, SkuCounter
from app.modules.catalog.schemas.catalog import CategoryBody, ProductBody
from app.modules.catalog.schemas.content import GuideBody
from app.modules.catalog.services import catalog, catalog_publication
from app.modules.catalog.services.guides import list_guides, save_guide
from gold_harness import CATEGORY, PRODUCT, fixture


@pytest.fixture
def database(monkeypatch):
    engine, db, session, product = fixture()
    db.get(Category, CATEGORY).sku_code = "BR"
    product.status = "draft"
    db.commit()
    monkeypatch.setattr(catalog, "images", AsyncMock(return_value=[]))
    monkeypatch.setattr(catalog_publication, "advisory", AsyncMock())
    yield db, session, product
    db.close()
    engine.dispose()


def body(**changes):
    return ProductBody.model_validate({"name": "Example bracelet", "slug": "example-bracelet", "category_id": CATEGORY,
                                      "description": "Legacy text", "price": "100", "status": "draft", **changes})


@pytest.mark.asyncio
async def test_codes_are_assigned_once_and_content_survives_older_clients(database):
    db, session, _ = database
    data = await catalog.save(session, "products", body(short_description="Short introduction",
        extended_description_markdown="## Details", key_highlights=["Verified feature"], length_mm="12.125"))
    assert data.sku == "0210-BR-0001" and data.length_mm == Decimal("12.125")
    category = Category(name="Rings", slug="rings", category_type="Gold", sku_code="RG")
    db.add(category)
    db.commit()
    saved = await catalog.save(session, "products", body(category_id=category.id), data.id)
    assert saved.sku == data.sku and saved.short_description == "Short introduction"
    assert saved.extended_description_markdown == "## Details" and saved.key_highlights == ["Verified feature"]
    assert saved.length_mm == Decimal("12.125")
    cleared = await catalog.save(session, "products", body(short_description="", length_mm=None, key_highlights=[]), data.id)
    assert cleared.short_description == "" and cleared.length_mm is None and cleared.key_highlights == []
    assert db.get(SkuCounter, "BR").last_value == 1 and db.get(SkuCounter, "RG") is None


@pytest.mark.asyncio
async def test_missing_code_and_slug_conflicts_do_not_consume_codes(database):
    db, session, _ = database
    category = db.get(Category, CATEGORY)
    category.sku_code = None
    db.commit()
    with pytest.raises(AppError) as error:
        await catalog.save(session, "products", body())
    assert error.value.code == "CATEGORY_SKU_REQUIRED"
    assert db.query(SkuCounter).count() == 0
    await session.rollback()
    category.sku_code = "BR"
    db.commit()
    first = await catalog.save(session, "products", body())
    with pytest.raises(AppError) as error:
        await catalog.save(session, "products", body())
    assert error.value.code == "CATALOG_CONFLICT"
    assert db.get(SkuCounter, "BR").last_value == 1
    assert (await catalog.save(session, "products", body(slug="second"))).sku == "0210-BR-0002"
    assert first.id != db.query(Product).filter(Product.slug == "second").one().id


@pytest.mark.asyncio
async def test_guide_kind_validation_public_visibility_and_curated_ids(database):
    db, session, product = database
    guide = await save_guide(session, GuideBody(kind="care", title="Care", content_markdown="Owner-approved instructions"))
    saved = await catalog.save(session, "products", body(care_guide_id=guide.id, related_product_ids=[PRODUCT]))
    assert saved.care_guide.title == "Care" and str(saved.related_product_ids[0]) == PRODUCT
    public = await catalog.output(session, "products", db.get(Product, saved.id))
    assert public.care_guide is None and public.related_product_ids == []
    await save_guide(session, GuideBody(kind="care", title="Care", content_markdown="Approved", is_active=True), guide.id)
    public = await catalog.output(session, "products", db.get(Product, saved.id))
    assert public.care_guide.content_markdown == "Approved"
    with pytest.raises(AppError) as error:
        await catalog.save(session, "products", body(size_guide_id=guide.id), saved.id)
    assert error.value.field_errors.keys() == {"size_guide_id"}
    await session.rollback()
    with pytest.raises(AppError) as error:
        await catalog.save(session, "products", body(related_product_ids=[saved.id]), saved.id)
    assert error.value.code == "INVALID_PRODUCT_CONTENT"
    await session.rollback()
    preserved = await catalog.save(session, "products", body(), saved.id)
    assert preserved.care_guide_id and len(preserved.related_product_ids) == 1
    await catalog.save(session, "products", body(care_guide_id=None, related_product_ids=[]), saved.id)
    assert db.query(RelatedProduct).count() == 0
    assert db.get(ProductGuide, guide.id) is not None


@pytest.mark.asyncio
async def test_shared_authenticity_with_independent_product_facts(database):
    db, session, _ = database
    draft = GuideBody(kind="authenticity", title="Shared information", content_markdown="Original")
    guide = await save_guide(session, draft)
    first = await catalog.save(session, "products", body(
        authenticity_guide_id=guide.id, authenticity_information="First piece details"))
    second = await catalog.save(session, "products", body(
        slug="second-piece", authenticity_guide_id=guide.id))
    assert first.authenticity_guide.id == guide.id
    assert (await list_guides(session, "authenticity", 1, 24))["total"] == 1
    assert (await list_guides(session, "care", 1, 24))["total"] == 0

    async def public(item):
        return await catalog.output(session, "products", db.get(Product, item.id))

    assert (await public(first)).authenticity_guide is None
    await save_guide(session, draft.model_copy(update={"is_active": True, "content_markdown": "Updated"}), guide.id)
    for item in (first, second):
        assert (await public(item)).authenticity_guide.content_markdown == "Updated"
    assert (await public(second)).authenticity_information is None
    preserved = await catalog.save(session, "products", body(), first.id)
    assert str(preserved.authenticity_guide_id) == guide.id
    assert preserved.authenticity_information == "First piece details"
    await save_guide(session, draft, guide.id)
    hidden = await public(first)
    assert hidden.authenticity_guide is None and hidden.authenticity_information == "First piece details"
    cleared = await catalog.save(session, "products", body(authenticity_guide_id=None), first.id)
    assert cleared.authenticity_guide_id is None and cleared.authenticity_information == "First piece details"
    assert str((await public(second)).authenticity_guide_id) == guide.id

    wrong = await save_guide(session, draft.model_copy(update={"kind": "care"}))
    with pytest.raises(AppError) as error:
        await catalog.save(session, "products", body(authenticity_guide_id=wrong.id), first.id)
    assert error.value.field_errors.keys() == {"authenticity_guide_id"}


@pytest.mark.parametrize("changes", [{"length_mm": "0"}, {"width_mm": "1.0001"}, {"audiences": ["men", "men"]},
    {"product_type": "food"}, {"key_highlights": [""]}, {"sku": "0210-BR-9999"}, {"material": ""}])
def test_content_contract_rejects_invalid_and_client_assigned_values(changes):
    with pytest.raises(ValidationError):
        body(**changes)


def test_category_code_format_and_immutability():
    from app.modules.catalog.services.sku import category_code
    request = CategoryBody(name="Bracelets", slug="bracelets", category_type="Gold")
    assert category_code(request) == "BR"
    with pytest.raises(ValidationError):
        CategoryBody(name="Rings", slug="rings", category_type="Gold", sku_code="rg")
    with pytest.raises(AppError) as error:
        category_code(CategoryBody(name="Rings", slug="rings", category_type="Gold", sku_code="RG"),
                      Category(sku_code="BR"))
    assert error.value.code == "SKU_CODE_IMMUTABLE"
