from app.modules.customers.docs.account_docs import PRIVATE
from app.schemas.envelope import ApiFailure

ADDRESS_PRIVATE = PRIVATE + (
    "Cookie-authenticated browser mutations require a trusted Origin, the CSRF cookie and X-CSRF-Token from GET /v1/auth/csrf. "
    "The frontend useApiRequest hook handles these automatically. Valid bearer authentication remains supported for API clients. "
    "Path identifier is an address UUID. Required fields cannot be cleared; optional fields may be null. "
)

ADDRESS_MESSAGES = {
    "listOwnedAddresses": "Addresses retrieved successfully.",
    "createOwnedAddress": "Address saved successfully.",
    "patchOwnedAddress": "Address updated successfully.",
    "deleteOwnedAddress": "Address deleted successfully.",
    "setDefaultAddress": "Default address updated successfully.",
}

ADDRESS_ERRORS = {
    status: {"model": ApiFailure, "description": description, "content": {"application/json": {"example": {
        "success": False, "status": status, "error": {"code": code, "message": message},
    }}}}
    for status, code, message, description in [
        (401, "UNAUTHENTICATED", "Sign in to continue.", "Missing, invalid or expired authentication."),
        (403, "EMAIL_NOT_VERIFIED", "Verify your email before continuing.", "Email verification or cookie origin/CSRF check failed."),
        (404, "ADDRESS_NOT_FOUND", "Address was not found.", "Address missing or owned by a different customer."),
        (409, "PROFILE_NOT_INITIALIZED", "Initialize your profile to continue.", "The verified identity has no application profile."),
        (422, "VALIDATION_ERROR", "The request contains invalid fields.", "Invalid payload/path; merged PATCH validation may use INVALID_ADDRESS."),
        (500, "INTERNAL_SERVER_ERROR", "The request could not be completed.", "Unexpected error; details are not exposed."),
        (503, "AUTH_UNAVAILABLE", "Authentication is temporarily unavailable.", "Authentication or database dependency unavailable."),
    ]
}
ADDRESS_ERRORS[422]["content"]["application/json"]["example"]["error"]["fieldErrors"] = {
    "local_area": ["Value error, Choose a local government area belonging to the selected state."]}
