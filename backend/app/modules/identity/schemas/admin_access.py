from typing import Literal

from pydantic import BaseModel, Field, ValidationInfo, field_validator

from app.core.permissions import PERMISSIONS, Permission
from app.modules.checkout.schemas.checkout import StrictBody

Role = Literal["customer", "admin", "super_admin"]
AssignableRole = Literal["admin", "customer"]

ROLE_DESCRIPTION = "super_admin holds every permission, admin holds the listed permissions and customer holds none."


class AccessBody(StrictBody):
    role: AssignableRole = Field(description="admin grants the listed permissions; customer removes all admin access. "
                                 "super_admin cannot be assigned through the API.")
    permissions: list[Permission] = Field(
        default_factory=list, validate_default=True, max_length=len(PERMISSIONS),
        description="Complete replacement set of module.action keys. Every action requires its module's view key. "
                    "Must be empty for customer and non-empty for admin.",
    )

    @field_validator("permissions")
    @classmethod
    def consistent(cls, permissions: list[str], info: ValidationInfo) -> list[str]:
        if len(set(permissions)) != len(permissions):
            raise ValueError("Each permission can only be selected once.")
        role = info.data.get("role")
        if role == "customer" and permissions:
            raise ValueError("Customers cannot hold administrator permissions.")
        if role == "admin" and not permissions:
            raise ValueError("Select at least one permission for an admin.")
        granted = set(permissions)
        missing = sorted({key.split(".")[0] for key in granted if f"{key.split('.')[0]}.view" not in granted})
        if missing:
            raise ValueError(f"Select View for {', '.join(name.replace('_', ' ') for name in missing)} before other actions.")
        return permissions


class AdminAccess(BaseModel):
    id: str = Field(description="Current administrator's opaque identity ID.")
    role: Role = Field(description=ROLE_DESCRIPTION)
    permissions: list[Permission] = Field(description="Effective permissions in catalogue order.")


class AdminUser(BaseModel):
    id: str = Field(description="Opaque identity ID. URL-encode it in paths.")
    name: str
    email: str
    role: Role = Field(description=ROLE_DESCRIPTION)
    permissions: list[Permission] = Field(description="Effective permissions in catalogue order.")


class AdminUserPage(BaseModel):
    items: list[AdminUser]
    total: int = Field(description="Matching users before pagination.")
    page: int
    page_size: int
