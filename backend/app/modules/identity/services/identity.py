from fastapi import Depends
from sqlalchemy import select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.identity.security.tokens import require_subject
from app.core.config import get_settings
from app.core.errors import AppError
from app.core.permissions import ALL_PERMISSIONS
from app.db.session import get_db_session
from app.modules.identity.models.profile import Profile, ProfilePermission
from app.modules.identity.schemas.auth import BootstrapBody


async def verified_identity(session: AsyncSession, subject: str):
    identity = (await session.execute(text(
        'SELECT id, email, name, "emailVerified" FROM neon_auth."user" WHERE id = :id'
    ), {"id": subject})).mappings().first()
    if not identity:
        raise AppError(code="IDENTITY_NOT_FOUND", message="This account no longer exists.", status_code=401)
    if not identity["emailVerified"]:
        raise AppError(code="EMAIL_NOT_VERIFIED", message="Verify your email before continuing.", status_code=403)
    return identity


async def bootstrap_profile(session: AsyncSession, subject: str, body: BootstrapBody) -> Profile:
    identity = await verified_identity(session, subject)
    admin_email = get_settings().initial_admin_email
    role = "super_admin" if admin_email and identity["email"].casefold() == admin_email.strip().casefold() else "customer"
    # ON CONFLICT makes concurrent first logins idempotent and never overwrites roles.
    await session.execute(insert(Profile).values(
        id=subject, email=identity["email"], name=identity["name"] or "",
        first_name=body.first_name, last_name=body.last_name, phone=body.phone, role=role,
    ).on_conflict_do_nothing(index_elements=[Profile.id]))
    await session.commit()
    profile = await session.get(Profile, subject)
    assert profile is not None
    return profile


async def current_profile(
    subject: str = Depends(require_subject),
    session: AsyncSession = Depends(get_db_session),
) -> Profile:
    await verified_identity(session, subject)
    profile = await session.scalar(select(Profile).where(Profile.id == subject))
    if not profile:
        raise AppError(code="PROFILE_NOT_INITIALIZED", message="Initialize your profile to continue.", status_code=409)
    return profile


async def require_admin(profile: Profile = Depends(current_profile)) -> Profile:
    if profile.role not in {"admin", "super_admin"}:
        raise AppError(code="FORBIDDEN", message="Administrator access is required.", status_code=403)
    return profile


async def effective_permissions(session: AsyncSession, profile: Profile) -> frozenset[str]:
    """Super admins hold everything, admins hold their stored keys and customers hold nothing."""
    if profile.role == "super_admin":
        return ALL_PERMISSIONS
    if profile.role != "admin":
        return frozenset()
    rows = await session.scalars(
        select(ProfilePermission.permission).where(ProfilePermission.profile_id == profile.id)
    )
    return frozenset(rows.all()) & ALL_PERMISSIONS


async def admin_permissions(
    profile: Profile = Depends(require_admin),
    session: AsyncSession = Depends(get_db_session),
) -> frozenset[str]:
    return await effective_permissions(session, profile)


def ensure_permission(granted: frozenset[str], *keys: str) -> None:
    """Raise 403 unless at least one of keys was granted."""
    if not granted.intersection(keys):
        raise AppError(code="FORBIDDEN", message="You do not have permission to do this.", status_code=403)


def require_permission(*keys: str):
    """Dependency allowing an administrator who holds any one of keys; returns their profile."""
    unknown = set(keys) - ALL_PERMISSIONS
    if not keys or unknown:
        raise ValueError(f"Unknown permissions: {sorted(unknown)}")

    async def check(
        profile: Profile = Depends(require_admin),
        granted: frozenset[str] = Depends(admin_permissions),
    ) -> Profile:
        ensure_permission(granted, *keys)
        return profile

    check.permissions = keys  # Lets tests prove every admin route declares a permission.
    return check


async def require_super_admin(profile: Profile = Depends(require_admin)) -> Profile:
    if profile.role != "super_admin":
        raise AppError(code="FORBIDDEN", message="Only a super admin can manage user access.", status_code=403)
    return profile
