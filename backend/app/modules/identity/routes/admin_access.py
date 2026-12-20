from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.modules.identity.docs.access_docs import ACCESS_DESCRIPTION, ACCESS_EXAMPLE, LIST_DESCRIPTION, LIST_EXAMPLE, NOT_FOUND, UPDATE_DESCRIPTION, UPDATE_EXAMPLE, UPDATE_FORBIDDEN, UPDATE_REQUEST, success
from app.modules.customers.docs.account_docs import ERRORS, PageNumber, PageSize, Session
from app.core.permissions import ordered
from app.modules.identity.models.profile import Profile
from app.modules.identity.schemas.admin_access import AccessBody, AdminAccess, AdminUser, AdminUserPage, Role
from app.schemas.envelope import ApiSuccess
from app.modules.identity.services.admin_access import update_access, user_page
from app.modules.identity.services.identity import admin_permissions, require_admin, require_super_admin

router = APIRouter(prefix="/admin", tags=["admin access"], responses=ERRORS)
SuperAdmin = Annotated[Profile, Depends(require_super_admin)]


@router.get("/access", response_model=ApiSuccess[AdminAccess], operation_id="getAdminAccess",
            summary="Read your administrator role and permissions", description=ACCESS_DESCRIPTION,
            responses={200: success(ACCESS_EXAMPLE)})
async def access(profile: Annotated[Profile, Depends(require_admin)],
                 granted: Annotated[frozenset[str], Depends(admin_permissions)]):
    data = AdminAccess(id=profile.id, role=profile.role, permissions=ordered(granted))
    return ApiSuccess(status=200, message="Access loaded.", data=data)


@router.get("/users", response_model=ApiSuccess[AdminUserPage], operation_id="listAdminUsers",
            summary="Search users and their access", description=LIST_DESCRIPTION,
            responses={200: success(LIST_EXAMPLE)})
async def users(session: Session, _: SuperAdmin, page: PageNumber = 1, page_size: PageSize = 24,
                q: str | None = Query(None, max_length=200, description="Literal case-insensitive name or email match."),
                role: Role | None = Query(None, description="Exact role. Omit for every role.")):
    data = await user_page(session, page, page_size, q, role)
    return ApiSuccess(status=200, message="Users loaded.", data=data)


@router.put("/users/{identifier}/access", response_model=ApiSuccess[AdminUser], operation_id="replaceUserAccess",
            summary="Assign or remove administrator access", description=UPDATE_DESCRIPTION,
            openapi_extra={"requestBody": {"content": {"application/json": {"example": UPDATE_REQUEST}}}},
            responses={200: success(UPDATE_EXAMPLE), 403: UPDATE_FORBIDDEN, 404: NOT_FOUND})
async def replace_access(identifier: str, body: AccessBody, session: Session, actor: SuperAdmin):
    data = await update_access(session, actor, identifier, body)
    return ApiSuccess(status=200, message="Access updated.", data=data)
