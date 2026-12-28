from uuid import UUID
from typing import Annotated
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.catalog.docs.catalog_docs import ERRORS
from app.db.session import get_db_session
from app.modules.identity.services.identity import require_permission
from app.modules.catalog.schemas.catalog import ProductBody, ProductData, Deleted, ProductPage
from app.schemas.envelope import ApiSuccess
from app.modules.catalog.services.catalog import save, remove
from app.modules.catalog.schemas.admin_detail import AdminProductDetail
from app.modules.catalog.services.admin_detail import admin_product_detail
from app.modules.catalog.services.catalog_page import product_page
from app.modules.catalog.schemas.catalog_filters import AdminProductFilters
from app.modules.catalog.docs.product_filter_docs import ADMIN_DESCRIPTION, ADMIN_LIST_RESPONSES
from app.modules.catalog.docs.product_messages import DETAIL_RESPONSE, product_success, product_update_responses
from app.modules.catalog.docs.content_docs import CONTENT_DESCRIPTION, content_failures

router = APIRouter(prefix="/admin/products", tags=["admin products"], responses=ERRORS)

@router.get("", response_model=ApiSuccess[ProductPage], operation_id="listAdminProducts",
            dependencies=[Depends(require_permission("products.view"))],
            summary="List products for administration", description=ADMIN_DESCRIPTION, responses=ADMIN_LIST_RESPONSES)
async def listing(filters: Annotated[AdminProductFilters, Query()], session: AsyncSession = Depends(get_db_session)):
    data = await product_page(session, public=False, filters=filters)
    return ApiSuccess(status=200, message="Products retrieved successfully.", data=data)

@router.get("/{identifier}", response_model=ApiSuccess[AdminProductDetail], operation_id="getAdminProduct",
            dependencies=[Depends(require_permission("products.view"))],
            summary="Review a product for administration",
            description="Verified administrator with products.view or super admin, by session or bearer. UUID identifier. "
            "Includes inactive guides, curated summaries in saved order and storefront visibility. Available stock "
            "excludes unexpired reservations and is null for supplier products. Prices are server-calculated in NGN. "
            "Legacy single-weight products remain supported." + CONTENT_DESCRIPTION,
            responses=product_success("Product retrieved successfully.", data=DETAIL_RESPONSE))
async def get_product(identifier: UUID, session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=200, message="Product retrieved successfully.", data=await admin_product_detail(session, str(identifier)))

@router.post("", status_code=201, response_model=ApiSuccess[ProductData], operation_id="createProduct",
             summary="Create a product", description="Requires administrator and cookie CSRF for browser writes. JSON fixed or starting_from pricing only. Gold-priced products require uses_gold_options=true. Configure one gram range per carat (explicitly enabled purities): weight_grams=1, max_weight_grams 1..999999999 and shared piece stock. Exact-weight rows remain supported for compatibility, but modes cannot be mixed. Stock/carats and exact/from presentation are derived by the backend; no making charge applies. Publication requires positive calculated prices and valid selling rates for every selected purity. Images reference completed uploads. Invalid fields return 422 and slug conflicts return 409." + CONTENT_DESCRIPTION,
             responses={**product_success("Product created successfully.", 201), **content_failures()})
async def create_product(body: ProductBody, session: AsyncSession = Depends(get_db_session),
                         admin=Depends(require_permission("products.create"))):
    return ApiSuccess(status=201, message="Product created successfully.", data=await save(session, "products", body, actor_id=admin.id))

@router.put("/{identifier}", response_model=ApiSuccess[ProductData], operation_id="replaceProduct",
            summary="Replace a product", description="Requires administrator and cookie CSRF for browser writes. Full replacement including images and gold_options. Preserve all physical counts by option. New options start at zero. Use inventory adjustments for changes (409 STOCK_CHANGED). Preserve returned option IDs and expected_stock; stale stock returns 409 STOCK_CHANGED. Exact options may convert to one range per carat (weight_grams=1, max_weight_grams 1..999999999 and zero stock before conversion). Saved gold drafts may switch to configured price: is_gold_karat_priced=false, uses_gold_options=false, positive NGN price, zero stock and empty gold_options. Unexpired holds block the switch (409 STOCK_RESERVED). Active/archived gold records must first be saved as drafts (409 GOLD_MODE_LOCKED); submitting draft status and a mode change together does not bypass this. Old options are retired, not deleted; historical snapshots/order amounts and reservation references remain unchanged. Range-to-exact gold conversion remains blocked (409 GOLD_RANGE_LOCKED). Active holds block bound changes/retirement or stock below holds. Publication validates every price/rate; failed writes preserve data/images." + CONTENT_DESCRIPTION,
            responses={**product_update_responses(), **content_failures()})
async def update_product(identifier: UUID, body: ProductBody, session: AsyncSession = Depends(get_db_session),
                         admin=Depends(require_permission("products.edit"))):
    return ApiSuccess(status=200, message="Product updated successfully.", data=await save(session, "products", body, str(identifier), actor_id=admin.id))

@router.delete("/{identifier}", response_model=ApiSuccess[Deleted], operation_id="deleteProduct",
               dependencies=[Depends(require_permission("products.delete"))],
               summary="Delete a product", description="Requires administrator. Active stock reservations return 409. Products with variants, external sales and weight-option products with recorded reservations/orders must be archived instead (409 ARCHIVE_REQUIRED), preserving option references. Historical order snapshots are preserved. Detached images are retained for safe cleanup after 24 hours.",
               responses=product_success("Product deleted successfully.", deleted=True))
async def delete_product(identifier: UUID, session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=200, message="Product deleted successfully.", data=await remove(session, "products", str(identifier)))

