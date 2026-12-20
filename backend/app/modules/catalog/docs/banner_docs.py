from app.modules.catalog.schemas.catalog import BannerData, Deleted
from app.schemas.envelope import ApiFailure, ApiSuccess

ID = "00000000-0000-4000-8000-000000000001"
BANNER_WRITE = (
    "Admin/super_admin only. Cookie writes require trusted Origin and X-CSRF-Token; bearer auth is also supported. "
    "application/json: title 1–200 characters, description 1–5000, internal route up to 300, "
    "is_active boolean (default false), nonnegative integer sort_order (default 0), exactly one completed "
    "banner-kind image with media_id UUID and alt 1–300 characters. Routes start with one slash and contain "
    "only supported path/query/fragment characters; external URLs, protocol-relative links and backslashes are rejected. "
    "Image upload permits JPEG/PNG/WebP/AVIF up to 8 MiB. Lower display orders appear first. "
    "Invalid fields/media return 422 with field errors; writes are atomic."
)


def banner_response(message, status=200, listing=False, deleted=False, public=False):
    data = {"id": ID, "title": "Considered details", "description": "Explore our latest collection.",
        "route": "/shop", "is_active": public, "sort_order": 0,
        "created_at": "2026-12-04T10:00:00Z", "updated_at": "2026-12-04T10:00:00Z",
        "images": [{"media_id": ID, "url": "https://storage.example.com/catalog-images/banner/editorial.webp",
                    "alt": "Gold jewellery on a neutral background", "position": 0}]}
    model = ApiSuccess[Deleted] if deleted else ApiSuccess[list[BannerData]] if listing else ApiSuccess[BannerData]
    return {status: {"model": model, "description": message, "content": {"application/json": {"example": {
        "success": True, "status": status, "message": message,
        "data": {"deleted": True} if deleted else [data] if listing else data}}}}}


def catalog_failure(status, code, message, fields=None):
    error = {"code": code, "message": message}
    if fields:
        error["fieldErrors"] = fields
    return {"model": ApiFailure, "description": message, "content": {"application/json": {"example": {
        "success": False, "status": status, "error": error}}}}


BANNER_ERRORS = {
    401: catalog_failure(401, "UNAUTHENTICATED", "Sign in to continue."),
    403: catalog_failure(403, "FORBIDDEN", "Administrator access is required."),
    404: catalog_failure(404, "NOT_FOUND", "This catalog record was not found."),
    409: catalog_failure(409, "CATALOG_CONFLICT", "A referenced image changed. Refresh and try again.",
                         {"images": ["A referenced image changed. Refresh and try again."]}),
    422: catalog_failure(422, "VALIDATION_ERROR", "The request contains invalid fields.",
                         {"title": ["String should have at least 1 character"]}),
    503: catalog_failure(503, "DATABASE_UNAVAILABLE", "This service is temporarily unavailable. Please try again."),
}
BANNER_ERRORS[403]["description"] += " Cookie writes also return 403 CSRF_REJECTED for invalid origin or missing/mismatched CSRF."
