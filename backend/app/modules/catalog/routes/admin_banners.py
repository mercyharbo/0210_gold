from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db_session
from app.modules.catalog.models.catalog import Banner
from app.modules.identity.services.identity import require_permission
from app.modules.catalog.schemas.catalog import BannerBody, BannerData, Deleted
from app.schemas.envelope import ApiSuccess
from app.modules.catalog.services.catalog import output, record, save, remove
from app.modules.catalog.docs.banner_docs import banner_response, BANNER_WRITE, BANNER_ERRORS

router = APIRouter(prefix="/admin/banners", tags=["admin banners"], responses=BANNER_ERRORS)

@router.get("", response_model=ApiSuccess[list[BannerData]], operation_id="listAdminBanners",
            dependencies=[Depends(require_permission("hero_banners.view"))],
            summary="List banners for administration", description="Requires admin or super_admin. Complete list including inactive records. Ordered ascending by display order, creation date and ID. No pagination or search parameters.", responses=banner_response("Banners retrieved successfully.", listing=True))
async def listing(session: AsyncSession = Depends(get_db_session)):
    rows = (await session.scalars(select(Banner).order_by(Banner.sort_order, Banner.created_at, Banner.id))).all()
    data = [await output(session, "banners", row) for row in rows]
    return ApiSuccess(status=200, message="Banners retrieved successfully.", data=data)

@router.get("/{identifier}", response_model=ApiSuccess[BannerData], operation_id="getAdminBanner",
            dependencies=[Depends(require_permission("hero_banners.view"))],
            summary="Read a banner for editing", description="Requires administrator. Identifier is a banner UUID; missing banners return 404 NOT_FOUND.", responses=banner_response("Banner retrieved successfully."))
async def detail(identifier: UUID, session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=200, message="Banner retrieved successfully.", data=await output(session, "banners", await record(session, "banners", str(identifier))))

@router.post("", status_code=201, response_model=ApiSuccess[BannerData], operation_id="createBanner",
             dependencies=[Depends(require_permission("hero_banners.create"))],
             summary="Create a banner", description=BANNER_WRITE + " New banners default inactive. Activation must be explicit.", responses=banner_response("Banner created successfully.", status=201))
async def create(body: BannerBody, session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=201, message="Banner created successfully.", data=await save(session, "banners", body))

@router.put("/{identifier}", response_model=ApiSuccess[BannerData], operation_id="replaceBanner",
            dependencies=[Depends(require_permission("hero_banners.edit"))],
            summary="Replace a banner", description=BANNER_WRITE + " Full replacement, not PATCH. Previous image remains attached if validation or saving fails. Missing ID returns 404.", responses=banner_response("Banner updated successfully."))
async def update(identifier: UUID, body: BannerBody, session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=200, message="Banner updated successfully.", data=await save(session, "banners", body, str(identifier)))

@router.delete("/{identifier}", response_model=ApiSuccess[Deleted], operation_id="deleteBanner",
               dependencies=[Depends(require_permission("hero_banners.delete"))],
               summary="Delete a banner", description="Requires administrator. Cookie writes require a trusted Origin and X-CSRF-Token. UUID identifier, no body. Removes the banner only; detached media remains eligible for existing cleanup after 24 hours. Missing banners return 404.", responses=banner_response("Banner deleted successfully.", deleted=True))
async def destroy(identifier: UUID, session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=200, message="Banner deleted successfully.", data=await remove(session, "banners", str(identifier)))

