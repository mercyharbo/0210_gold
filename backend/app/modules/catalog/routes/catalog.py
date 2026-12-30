from typing import Annotated
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.catalog.docs.catalog_docs import ERRORS
from app.db.session import get_db_session
from app.modules.catalog.models.catalog import Banner, Category, Product, ProductOption
from app.modules.catalog.schemas.catalog import BannerData, Karat, PriceData, ProductData, ProductPage, Slug
from app.modules.catalog.schemas.public_category import PublicCategory
from app.modules.catalog.services.public_categories import public_categories
from app.schemas.envelope import ApiSuccess
from app.modules.catalog.services.catalog import fail, output, rates
from app.modules.catalog.services.catalog_page import product_page
from app.modules.pricing.services.pricing import calculate_price
from app.modules.catalog.schemas.catalog_filters import ProductFilters
from app.modules.catalog.docs.product_filter_docs import PUBLIC_DESCRIPTION, PRODUCT_LIST_RESPONSES
from app.modules.catalog.docs.banner_docs import banner_response
from app.modules.catalog.docs.content_docs import CONTENT_DESCRIPTION
from app.modules.catalog.services.recommendations import recommendations
from app.modules.pricing.docs.gold import PRICE_EXAMPLE

router = APIRouter(prefix="/catalog", tags=["catalog"], responses=ERRORS)


@router.get("/products", response_model=ApiSuccess[ProductPage], operation_id="listPublicProducts",
            summary="Search published products", description=PUBLIC_DESCRIPTION, responses=PRODUCT_LIST_RESPONSES)
async def products(filters: Annotated[ProductFilters, Query()], session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=200, message="Products retrieved successfully.",
                      data=await product_page(session, filters=filters))


async def public_product(session: AsyncSession, slug: str):
    item = await session.scalar(select(Product).join(Category).where(
        Product.slug == slug, Product.status == "active", Category.is_active.is_(True)))
    if not item:
        fail("NOT_FOUND", "Product was not found.", 404)
    return item


@router.get("/products/{slug}", response_model=ApiSuccess[ProductData], operation_id="getPublicProduct",
            summary="Read a published product by slug", description="Public. Includes ordered images, selectable options, active embedded guides and backend-calculated display price. Curated target IDs are not exposed." + CONTENT_DESCRIPTION)
async def product(slug: str, session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=200, message="Product retrieved successfully.", data=await output(session, "products", await public_product(session, slug)))


@router.get("/products/{slug}/recommendations", response_model=ApiSuccess[list[ProductData]], operation_id="listProductRecommendations",
            summary="Read curated and similar purchasable products", description="Public; slug must resolve to an active product in an active category (404 NOT_FOUND otherwise). "
            "limit=1..12, default 8. Ordered curated selections first, then same category/type with compatible configured audiences. "
            "Excludes source, duplicates, inactive categories, drafts, archived records and unavailable/non-positive prices or stock. "
            "Availability is a snapshot; checkout remains authoritative. Bounded fallback examines up to 48 candidates, so fewer results or [] is valid. "
            "No tracking, inferred popularity or personalisation. Returns message: Product suggestions retrieved successfully.",
            responses={200: {"content": {"application/json": {"example": {"success": True, "status": 200,
                "message": "Product suggestions retrieved successfully.", "data": []}}}}})
async def suggestions(slug: str, session: AsyncSession = Depends(get_db_session), limit: int = Query(8, ge=1, le=12)):
    source = await public_product(session, slug)
    return ApiSuccess(status=200, message="Product suggestions retrieved successfully.",
                      data=await recommendations(session, source, limit))


@router.get("/products/{slug}/price", response_model=ApiSuccess[PriceData], operation_id="previewProductPrice",
            summary="Calculate a selected-option price", description="Public read. Pass variant_id alone for an exact size/colour price. Unknown or mismatched variants return 422 INVALID_VARIANT. Pass gold_option_id and optionally its matching karat. For a range, weight_grams selects a gram weight within 1..max_weight_grams; omitted weight previews the 1g minimum. Checkout requires an explicit range weight. Exact/legacy products reject weight_grams; other products reject gold_option_id. Invalid selection returns 422 INVALID_WEIGHT/INVALID_GOLD_OPTION. Missing selection returns the lowest purchasable price; sold-out options return available=false. NGN Decimal arithmetic rounded half up to whole naira. No reservation, provider call or public supplier rates. Approved selling-rate breakdowns are opt-in; supplier provenance is never included.",
            responses={200: {"content": {"application/json": {"example": {"success": True, "status": 200,
                "message": "Product price calculated.", "data": PRICE_EXAMPLE}}}}})
async def price(slug: str, variant_id: UUID | None = Query(None, description="Active fixed-price variant ID for this product."), karat: Karat | None = None, gold_option_id: UUID | None = None,
                weight_grams: Decimal | None = Query(None, ge=1, le=999999999, max_digits=12, decimal_places=3,
                    description="Decimal grams per piece, up to three decimal places within the saved range; omit for exact-weight products."), session: AsyncSession = Depends(get_db_session)):
    item = await public_product(session, slug)
    if variant_id or getattr(item, "variant_revision", 0):
        from app.modules.catalog.services.variants import read_variants, variant_price
        if karat or gold_option_id or weight_grams is not None:
            fail("INVALID_VARIANT", "Choose a variant without gold options.", field="variant_id")
        variants = await read_variants(session, [item])
        return ApiSuccess(status=200, message="Product price calculated.", data=variant_price(variants[item.id], variant_id))
    karats = list((await session.scalars(select(ProductOption.value).where(
        ProductOption.product_id == item.id, ProductOption.kind == "gold_karats"))).all())
    if karat and karat not in karats:
        fail("INVALID_OPTION", "Choose an available karat.", field="karat")
    from app.modules.catalog.services.gold_options import read_options
    choices = await read_options(session, [item.id]) if item.uses_gold_options else []
    if gold_option_id and not any(row.id == str(gold_option_id) and (not karat or row.karat == karat) for row in choices):
        fail("INVALID_GOLD_OPTION", "Select an available weight for this product and carat.", field="gold_option_id")
    from app.modules.pricing.services.gold_weights import selected_weight
    selected = next((row for row in choices if row.id == str(gold_option_id)), None)
    selected_weight(selected, weight_grams)
    return ApiSuccess(status=200, message="Product price calculated.", data=calculate_price(item, await rates(session), karats, karat,
        choices, str(gold_option_id) if gold_option_id else None, weight_grams))


@router.get("/categories", response_model=ApiSuccess[list[PublicCategory]], operation_id="listPublicCategories",
            summary="Read active categories", description="Public read without authentication or pagination. "
            "Ordered by sort order, name and ID. Includes featured-card configuration, optional cover and published "
            "product count, including sold-out products. Empty active categories return zero. No stock guarantees. "
            "Use ?filters_for=gold-jewellery to include all published filter choices for that category, independent "
            "of product pagination. Unknown or inactive slugs leave all filter_options null. Invalid slugs return 422.")
async def categories(
    filters_for: Annotated[Slug | None, Query(description="Exact active category slug for optional filter choices.")] = None,
    session: AsyncSession = Depends(get_db_session),
):
    return ApiSuccess(status=200, message="Categories retrieved successfully.", data=await public_categories(session, filters_for))


@router.get("/banners", response_model=ApiSuccess[list[BannerData]], operation_id="listPublicBanners",
            summary="Read active hero banners", description="Public. Active records only, ordered ascending by display order, creation date and ID; routes are internal website paths.", responses=banner_response("Banners retrieved successfully.", listing=True, public=True))
async def banners(session: AsyncSession = Depends(get_db_session)):
    rows = (await session.scalars(select(Banner).where(Banner.is_active.is_(True)).order_by(Banner.sort_order, Banner.created_at, Banner.id))).all()
    return ApiSuccess(status=200, message="Banners retrieved successfully.", data=[await output(session, "banners", row) for row in rows])
