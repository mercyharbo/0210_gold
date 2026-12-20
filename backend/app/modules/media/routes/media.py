from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db_session
from app.modules.identity.models.profile import Profile
from app.modules.catalog.schemas.catalog import Deleted
from app.schemas.envelope import ApiSuccess
from app.modules.media.schemas.media import CleanupData, MediaData, UploadBody, UploadData
from app.modules.identity.services.identity import admin_permissions, require_permission
from app.modules.media.services.media import UPLOAD_MODULES, begin_upload, cleanup, complete_upload, delete_media, require_media_kind
from app.modules.media.docs.media_docs import upload_response, completion_response, MEDIA_ERRORS

router = APIRouter(prefix="/admin/media", tags=["admin media"], responses=MEDIA_ERRORS)
# Images are only uploaded while creating or editing a catalog record.
MEDIA_WRITERS = tuple(f"{module}.{action}" for module in UPLOAD_MODULES.values() for action in ("create", "edit"))
media_writer = require_permission(*MEDIA_WRITERS)


@router.post("/uploads", status_code=201, response_model=ApiSuccess[UploadData], operation_id="authorizeImageUpload",
             summary="Authorize an image upload", description="Admin/super_admin only. Cookie writes require trusted Origin and X-CSRF-Token. JSON kind/content_type/size: returns a 5-minute presigned PUT URL. Upload the raw file directly with the returned Content-Type header and exact declared byte length. Up to 5 MiB for product/category or 8 MiB for banners; JPEG/PNG/WebP/AVIF only. Completion is required before attaching. Oversize/invalid fields return 422; unavailable storage returns 503.", responses=upload_response)
async def upload(body: UploadBody, admin: Profile = Depends(media_writer),
                 granted: frozenset[str] = Depends(admin_permissions), session: AsyncSession = Depends(get_db_session)):
    require_media_kind(body.kind, granted)
    return ApiSuccess(status=201, message="Image upload authorized.", data=await begin_upload(session, admin.id, body))


@router.post("/{identifier}/complete", response_model=ApiSuccess[MediaData], operation_id="completeImageUpload",
             summary="Validate and finalize an upload",
             description="Admin/super_admin only. Cookie writes require trusted Origin and X-CSRF-Token. Requires create or edit for the stored image kind. UUID identifier, no body. Only the original uploader can complete it. Validates size, type and full decoding of a single image up to 16 megapixels before copying to an immutable key. Idempotent retries return the existing final image. Invalid files return 422 and cannot be attached; missing media returns 404; unavailable storage returns 503.", responses=completion_response)
async def complete(identifier: UUID, admin: Profile = Depends(media_writer), granted: frozenset[str] = Depends(admin_permissions),
                   session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=200, message="Image uploaded and validated.", data=await complete_upload(session, str(identifier), granted, admin.id))


@router.delete("/{identifier}", response_model=ApiSuccess[Deleted], operation_id="deleteManagedImage",
               dependencies=[Depends(media_writer)], summary="Delete an unused managed image",
               description="Requires create or edit for the stored image kind. Cannot delete an image still referenced by any catalog record (409). Accepts managed media IDs, never arbitrary URLs or keys.")
async def delete(identifier: UUID, granted: frozenset[str] = Depends(admin_permissions),
                   session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=200, data=await delete_media(session, str(identifier), granted))


@router.post("/cleanup", response_model=ApiSuccess[CleanupData], operation_id="cleanupUnusedImages",
             dependencies=[Depends(media_writer)], summary="Clean abandoned images",
             description="Only processes kinds for which the caller has create or edit. No body. Deletes at most 100 managed uploads older than 24 hours with no catalog references; safe to repeat. Does not delete referenced images.")
async def clean(granted: frozenset[str] = Depends(admin_permissions), session: AsyncSession = Depends(get_db_session)):
    return ApiSuccess(status=200, data=await cleanup(session, granted))
