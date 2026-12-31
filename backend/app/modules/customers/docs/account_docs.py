from typing import Annotated
from fastapi import Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.checkout.docs.commerce_docs import RESPONSES
from app.db.session import get_db_session
from app.modules.identity.models.profile import Profile
from app.schemas.envelope import ApiFailure
from app.modules.identity.services.identity import admin_permissions, current_profile, require_admin, require_permission

Session = Annotated[AsyncSession, Depends(get_db_session)]
Customer = Annotated[Profile, Depends(current_profile)]
# Any admin or super_admin, for personal admin features such as their notification inbox.
Admin = Annotated[Profile, Depends(require_admin)]
Granted = Annotated[frozenset[str], Depends(admin_permissions)]


def Allowed(*permissions: str):
    """An administrator holding any one of permissions (super_admin always passes)."""
    return Annotated[Profile, Depends(require_permission(*permissions))]


PageNumber = Annotated[int, Query(ge=1, description="One-based page number.")]
PageSize = Annotated[int, Query(ge=1, le=100, description="Items per page; maximum 100.")]
ERRORS = {key: value for key, value in RESPONSES.items() if key not in (400, 413)}

PRIVATE = "Requires a verified Neon identity and initialized application profile. Customer data is owner-scoped; another customer's resource returns 404. "
ACCOUNT_MESSAGES = {
    "listCustomerNotifications": "Notifications loaded.",
    "readCustomerNotification": "Notification marked as read.",
    "readAllCustomerNotifications": "All notifications marked as read.",
    "listOwnedWishlist": "Wishlist loaded.",
    "addWishlistProduct": "Product saved to your wishlist.",
    "removeWishlistProduct": "Product removed from your wishlist.",
    "getAdminCustomerMetrics": "Customer metrics loaded.",
    "listAdminCustomers": "Customers loaded.",
    "getAdminCustomer": "Customer loaded.",
    "transitionOrderFulfilment": "Order delivery status updated.",
    "bulkTransitionOrderFulfilment": "Order delivery statuses updated.",
    "getCategoryPreferences": "Shopping preferences loaded.",
    "replaceCategoryPreferences": "Shopping preferences saved.",
    "listOwnedOrderHistory": "Order history loaded.",
}
ADMIN = "Requires a verified Neon identity and database-owned admin or super_admin role. "

CUSTOMER_NOT_FOUND = {"model": ApiFailure, "description": "Missing or non-customer identity; no administrator profile is returned.",
    "content": {"application/json": {"example": {
        "success": False, "status": 404, "error": {"code": "CUSTOMER_NOT_FOUND", "message": "Customer was not found."},
    }}}}

PROFILE_UPDATE_EXAMPLE = {
    "success": True, "status": 200, "message": "Profile updated successfully.",
    "data": {
        "id": "identity_example", "email": "ada@example.com", "name": "Ada James",
        "first_name": "Ada", "last_name": "James", "phone": "+2348012345678", "role": "customer",
        "created_at": "2026-11-18T12:00:00Z", "updated_at": "2026-11-23T12:00:00Z",
    },
}


def directory_error(status, code, message, **details):
    return {"model": ApiFailure, "description": message, "content": {"application/json": {"example": {
        "success": False, "status": status, "error": {"code": code, "message": message, **details},
    }}}}


DIRECTORY_ERRORS = {
    401: directory_error(401, "UNAUTHENTICATED", "Sign in to continue."),
    403: directory_error(403, "FORBIDDEN", "Administrator access is required."),
    500: ERRORS[500],
    503: directory_error(503, "DATABASE_NOT_CONFIGURED", "This service is temporarily unavailable. Please contact support."),
}
DIRECTORY_VALIDATION = directory_error(
    422, "VALIDATION_ERROR", "The request contains invalid fields.",
    fieldErrors={"query.page": ["Input should be greater than or equal to 1"]},
)

WISHLIST_ERRORS = {
    401: DIRECTORY_ERRORS[401],
    403: directory_error(403, "EMAIL_NOT_VERIFIED", "Verify your email before continuing."),
    404: directory_error(404, "PRODUCT_NOT_FOUND", "Product was not found."),
    409: directory_error(409, "PROFILE_NOT_INITIALIZED", "Initialize your profile to continue."),
    422: directory_error(422, "VALIDATION_ERROR", "The request contains invalid fields.",
                         fieldErrors={"path.product_id": ["Input should be a valid UUID, invalid length: expected 32 characters, found 3"]}),
    503: DIRECTORY_ERRORS[503],
}
