from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Body, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db_session
from app.modules.catalog.docs.content_docs import GUIDE_BODY, GUIDE_DESCRIPTION, guide_responses
from app.modules.catalog.schemas.content import GuideBody, GuideData, GuideKind, GuidePage
from app.modules.catalog.services.guides import list_guides, read_guide, save_guide
from app.modules.identity.services.identity import require_permission
from app.schemas.envelope import ApiSuccess

router = APIRouter(prefix="/admin/product-guides", tags=["admin product guides"])
Session = Annotated[AsyncSession, Depends(get_db_session)]


@router.get("", response_model=ApiSuccess[GuidePage], operation_id="listAdminProductGuides",
            dependencies=[Depends(require_permission("products.view"))],
            summary="List reusable care and sizing guides", description=GUIDE_DESCRIPTION +
            " Optional kind filter; one-based page, page_size 1..100. Includes inactive guides; sorted title then ID.",
            responses=guide_responses("Product guides retrieved successfully.", listing=True))
async def listing(session: Session, kind: GuideKind | None = None,
                  page: int = Query(1, ge=1), page_size: int = Query(24, ge=1, le=100)):
    return ApiSuccess(status=200, message="Product guides retrieved successfully.",
                      data=await list_guides(session, kind, page, page_size))


@router.get("/{identifier}", response_model=ApiSuccess[GuideData], operation_id="getAdminProductGuide",
            dependencies=[Depends(require_permission("products.view"))],
            summary="Read a reusable product guide", description=GUIDE_DESCRIPTION + " UUID identifier; includes inactive content.",
            responses=guide_responses("Product guide retrieved successfully."))
async def detail(identifier: UUID, session: Session):
    return ApiSuccess(status=200, message="Product guide retrieved successfully.", data=await read_guide(session, str(identifier)))


@router.post("", status_code=201, response_model=ApiSuccess[GuideData], operation_id="createProductGuide",
             dependencies=[Depends(require_permission("products.edit"))],
             summary="Create a reusable product guide", description=GUIDE_DESCRIPTION,
             responses=guide_responses("Product guide created successfully.", 201))
async def create(body: Annotated[GuideBody, Body(openapi_examples={"care": {"value": GUIDE_BODY}})], session: Session):
    return ApiSuccess(status=201, message="Product guide created successfully.", data=await save_guide(session, body))


@router.put("/{identifier}", response_model=ApiSuccess[GuideData], operation_id="replaceProductGuide",
            dependencies=[Depends(require_permission("products.edit"))],
            summary="Replace a reusable product guide", description=GUIDE_DESCRIPTION + " UUID identifier; full replacement.",
            responses=guide_responses("Product guide updated successfully."))
async def replace(identifier: UUID,
                  body: Annotated[GuideBody, Body(openapi_examples={"care": {"value": GUIDE_BODY}})], session: Session):
    return ApiSuccess(status=200, message="Product guide updated successfully.",
                      data=await save_guide(session, body, str(identifier)))
