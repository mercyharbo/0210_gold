"""OpenAPI descriptions and sanitized examples for administrator access management."""
from app.schemas.envelope import ApiFailure

AUTH = ("Requires a verified Neon identity (cookie session or bearer token). "
        "Cookie writes require a trusted Origin and X-CSRF-Token, attached automatically by useApiRequest. ")

ACCESS_DESCRIPTION = (AUTH + "Any admin or super_admin. No body. Returns the caller's role and effective permissions: "
                      "super_admin holds every permission, admin holds the stored set. Use it to show or hide admin "
                      "controls; FastAPI still enforces every permission on each admin endpoint. Customers receive 403.")

LIST_DESCRIPTION = (AUTH + "super_admin only; admins and customers receive 403. Read-only. Optional q is a literal "
                    "case-insensitive name/email match (percent and underscore are not wildcards); optional role is "
                    "exact. Filters combine before counting. Sorted by case-insensitive name, then ID. Defaults "
                    "page=1, page_size=24 (maximum 100). Includes customers so an existing account can be promoted.")

UPDATE_DESCRIPTION = (AUTH + "super_admin only. Path uses the URL-encoded opaque identity ID. Full replacement of role "
                      "and permissions; identical retries are harmless. role admin requires at least one permission and "
                      "every module action requires that module's view key. role customer requires an empty list and "
                      "removes admin access while keeping the account, orders and reviews. super_admin cannot be "
                      "assigned here. Changing your own access or a super_admin's access returns 403 "
                      "ACCESS_CHANGE_FORBIDDEN. Unknown users return 404 USER_NOT_FOUND; unknown or inconsistent "
                      "permissions return 422 with fieldErrors.permissions. Changes apply on the user's next request. "
                      "No account creation, invitation, name, email or password changes.")

ADMIN_USER = {
    "id": "identity_example", "name": "Ada Okafor", "email": "ada@example.com", "role": "admin",
    "permissions": ["dashboard.view", "orders.view", "orders.manage_delivery", "customers.view"],
}
ACCESS_EXAMPLE = {"success": True, "status": 200, "message": "Access loaded.",
                  "data": {"id": "identity_example", "role": "admin",
                           "permissions": ["dashboard.view", "orders.view", "orders.manage_delivery"]}}
LIST_EXAMPLE = {"success": True, "status": 200, "message": "Users loaded.",
                "data": {"items": [ADMIN_USER], "total": 1, "page": 1, "page_size": 24}}
UPDATE_REQUEST = {"role": "admin", "permissions": ["dashboard.view", "orders.view", "orders.manage_delivery"]}
UPDATE_EXAMPLE = {"success": True, "status": 200, "message": "Access updated.", "data": ADMIN_USER}


def success(example: dict) -> dict:
    return {"content": {"application/json": {"example": example}}}


def failure(status: int, code: str, message: str, description: str) -> dict:
    return {"model": ApiFailure, "description": description, "content": {"application/json": {"example": {
        "success": False, "status": status, "error": {"code": code, "message": message}}}}}


NOT_FOUND = failure(404, "USER_NOT_FOUND", "User was not found.", "No profile has this identity ID.")
UPDATE_FORBIDDEN = failure(403, "ACCESS_CHANGE_FORBIDDEN", "You cannot change your own access.",
                           "Caller is not a super_admin (FORBIDDEN), or the target is the caller or a super_admin.")
