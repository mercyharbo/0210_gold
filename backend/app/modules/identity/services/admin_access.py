from sqlalchemy import delete, func, or_, select

from app.core.errors import AppError
from app.core.logging import get_logger
from app.core.permissions import ALL_PERMISSIONS, ordered
from app.modules.identity.models.profile import Profile, ProfilePermission
from app.modules.identity.schemas.admin_access import AccessBody, AdminUser


def escape(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


async def stored_permissions(session, profile_ids: list[str]) -> dict[str, set[str]]:
    granted: dict[str, set[str]] = {key: set() for key in profile_ids}
    if not profile_ids:
        return granted
    rows = await session.execute(select(ProfilePermission.profile_id, ProfilePermission.permission)
                                 .where(ProfilePermission.profile_id.in_(profile_ids)))
    for profile_id, permission in rows.all():
        granted[profile_id].add(permission)
    return granted


def user_data(profile: Profile, stored: set[str]) -> AdminUser:
    permissions = ALL_PERMISSIONS if profile.role == "super_admin" else stored if profile.role == "admin" else set()
    return AdminUser(id=profile.id, name=profile.name, email=profile.email, role=profile.role,
                     permissions=ordered(permissions))


async def user_page(session, page: int, page_size: int, q: str | None, role: str | None) -> dict:
    filters = []
    if q and q.strip():
        pattern = f"%{escape(q.strip())}%"
        filters.append(or_(Profile.name.ilike(pattern, escape="\\"), Profile.email.ilike(pattern, escape="\\")))
    if role:
        filters.append(Profile.role == role)

    total = await session.scalar(select(func.count()).select_from(Profile).where(*filters))
    profiles = (await session.scalars(
        select(Profile).where(*filters).order_by(func.lower(Profile.name), Profile.id)
        .offset((page - 1) * page_size).limit(page_size)
    )).all()
    granted = await stored_permissions(session, [profile.id for profile in profiles])
    items = [user_data(profile, granted[profile.id]) for profile in profiles]
    return {"items": items, "total": total, "page": page, "page_size": page_size}


async def update_access(session, actor: Profile, user_id: str, body: AccessBody) -> AdminUser:
    """Replace a user's role and permission set atomically.

    Every profile was created from a verified identity (see bootstrap_profile), so promotion needs no
    separate verification check. Self and super-admin edits are refused to prevent lockouts.
    """
    if actor.role != "super_admin":
        raise AppError(code="ACCESS_CHANGE_FORBIDDEN", message="Only a super administrator can change access.", status_code=403)
    profile = await session.scalar(select(Profile).where(Profile.id == user_id).with_for_update()
                                   .execution_options(populate_existing=True))
    if not profile:
        raise AppError(code="USER_NOT_FOUND", message="User was not found.", status_code=404)
    if profile.id == actor.id:
        raise AppError(code="ACCESS_CHANGE_FORBIDDEN", message="You cannot change your own access.", status_code=403)
    if profile.role == "super_admin":
        raise AppError(code="ACCESS_CHANGE_FORBIDDEN", message="Super admin access cannot be changed here.",
                       status_code=403)

    await session.execute(delete(ProfilePermission).where(ProfilePermission.profile_id == profile.id))
    previous = profile.role
    profile.role = body.role
    for permission in body.permissions:
        session.add(ProfilePermission(profile_id=profile.id, permission=permission))
    await session.commit()
    get_logger(__name__).info("security access_changed previous_role=%s role=%s permission_count=%d",
                              previous, body.role, len(body.permissions))
    return user_data(profile, set(body.permissions))
