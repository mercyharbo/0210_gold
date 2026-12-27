from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Body, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db_session
from app.modules.catalog.docs import store_settings as docs
from app.modules.catalog.models.catalog import StoreSettings
from app.modules.catalog.schemas.catalog_settings import SettingsBody
from app.modules.catalog.schemas.settings_edit import (
    AdminSettings, DeliveryEdit, DeliveryExample, DeliveryPreview, GeneralEdit,
)
from app.modules.catalog.services.store_settings import admin_settings, delivery_fee, public_settings, save_settings
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import require_permission
from app.schemas.envelope import ApiSuccess

router = APIRouter(tags=["catalog settings"])
Session = Annotated[AsyncSession, Depends(get_db_session)]
Editor = Annotated[Profile, Depends(require_permission("settings.update"))]
Viewer = Annotated[Profile, Depends(require_permission("settings.view"))]


@router.get("/catalog/settings", response_model=ApiSuccess[SettingsBody], operation_id="getStorefrontSettings",
            summary="Read public business and delivery information",
            description="Public. Fees are NGN. An empty coverage or null schedule makes no delivery promise. "
            "No operator details or revisions are returned.",
            responses=docs.responses(docs.LOADED, docs.PUBLIC, public=True))
async def settings(session: Session):
    return ApiSuccess(status=200, message=docs.LOADED, data=public_settings(await session.get(StoreSettings, 1)))


@router.get("/admin/settings", response_model=ApiSuccess[AdminSettings], operation_id="getAdminSettings",
            summary="Review the latest settings and private section revisions",
            description=docs.AUTH + "Includes the latest editor and UTC time per section. No write.",
            responses=docs.responses(docs.LOADED, docs.ADMIN, read=True))
async def read_settings(response: Response, session: Session, actor: Viewer):
    response.headers["Cache-Control"] = "private, no-store"
    return ApiSuccess(status=200, message=docs.LOADED, data=admin_settings(await session.get(StoreSettings, 1)))


@router.patch("/admin/settings", response_model=ApiSuccess[AdminSettings], operation_id="updateSettingsSection",
              summary="Save one reviewed business or delivery section",
              description=docs.AUTH + "Send the complete selected section and its last revision or explicit null initially. "
              "409 SETTINGS_CHANGED preserves the newer version. Success records the latest editor, UTC time and "
              "revision for this section. Other sections and historical orders remain unchanged. New quotes use the "
              "updated NGN fee. A positive threshold waives it at or above that subtotal. Coverage is information only.",
              responses=docs.responses(docs.SAVED, docs.ADMIN))
async def patch_settings(response: Response, session: Session, actor: Editor,
                         body: GeneralEdit | DeliveryEdit = Body(discriminator="section")):
    response.headers["Cache-Control"] = "private, no-store"
    return ApiSuccess(status=200, message=docs.SAVED, data=await save_settings(session, actor, body))


@router.post("/admin/settings/delivery-preview", response_model=ApiSuccess[DeliveryExample],
             operation_id="previewDeliveryFee", summary="Preview delivery on a sample subtotal",
             description=docs.AUTH + "Uses checkout rules on the submitted NGN amounts. No writes, quotes or reservations.",
             responses=docs.responses(docs.CALCULATED, {"currency": "NGN", "subtotal": "100000.00",
                                                       "delivery": "0", "total": "100000.00"}, preview=True))
async def preview(actor: Viewer, body: DeliveryPreview = Body(openapi_examples={"threshold": {"value": docs.PREVIEW}})):
    fee = delivery_fee(body, body.subtotal)
    data = DeliveryExample(subtotal=body.subtotal, delivery=fee, total=body.subtotal + fee)
    return ApiSuccess(status=200, message=docs.CALCULATED, data=data)


@router.put("/admin/settings", response_model=ApiSuccess[SettingsBody], operation_id="replaceStoreSettings",
            deprecated=True, summary="Replace both settings sections with revision checks",
            description=docs.AUTH + "Legacy full replacement. Omitted fields reset to defaults. Send both current section "
            "revisions as query parameters, omitting only untouched sections. Stale or missing revisions return 409. "
            "Invalid combined settings return 422 INVALID_SETTINGS. Use PATCH for new integrations.",
            responses=docs.responses(docs.SAVED, docs.PUBLIC))
async def replace_settings(session: Session, actor: Editor,
                           body: SettingsBody = Body(openapi_examples={"replace": {"value": docs.PUBLIC}}),
                           general_revision: UUID | None = Query(None, description="Latest business revision."),
                           delivery_revision: UUID | None = Query(None, description="Latest delivery revision.")):
    await save_settings(session, actor, body, {"general": general_revision, "delivery": delivery_revision})
    return ApiSuccess(status=200, message=docs.SAVED, data=body)
