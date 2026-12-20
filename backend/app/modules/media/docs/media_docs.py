from app.schemas.envelope import ApiSuccess
from app.modules.media.schemas.media import MediaData, UploadData
from app.modules.catalog.docs.banner_docs import catalog_failure

ID = "00000000-0000-4000-8000-000000000001"
upload_response = {201: {"model": ApiSuccess[UploadData], "description": "Image upload authorized.",
    "content": {"application/json": {"example": {"success": True, "status": 201,
        "message": "Image upload authorized.", "data": {"media_id": ID,
            "upload_url": "https://storage.example.com/pending/banner/example.webp?example=not-a-real-signature",
            "headers": {"Content-Type": "image/webp"}, "expires_in": 300}}}}}}
completion_response = {200: {"model": ApiSuccess[MediaData], "description": "Image uploaded and validated.",
    "content": {"application/json": {"example": {"success": True, "status": 200,
        "message": "Image uploaded and validated.", "data": {"media_id": ID,
            "url": "https://storage.example.com/catalog-images/banner/example.webp"}}}}}}

completion_response[403] = catalog_failure(403, "FORBIDDEN", "Only the original uploader can complete this upload.")
completion_response[422] = catalog_failure(422, "INVALID_IMAGE", "Upload a valid single image of at most 16 megapixels.",
                                           {"file": ["Upload a valid single image of at most 16 megapixels."]})
completion_response[422]["description"] += " Invalid identifiers return VALIDATION_ERROR."

MEDIA_ERRORS = {
    401: catalog_failure(401, "UNAUTHENTICATED", "Sign in to continue."),
    403: catalog_failure(403, "FORBIDDEN", "Administrator access is required."),
    404: catalog_failure(404, "NOT_FOUND", "Upload was not found."),
    409: catalog_failure(409, "MEDIA_IN_USE", "Remove this image from its catalog record before deleting it."),
    422: catalog_failure(422, "VALIDATION_ERROR", "The request contains invalid fields.",
                         {"size": ["Input should be less than or equal to 8388608"]}),
    503: catalog_failure(503, "STORAGE_UNAVAILABLE", "Image storage is currently unavailable."),
}
MEDIA_ERRORS[403]["description"] += " Cookie writes also require valid origin and CSRF (403 CSRF_REJECTED)."
MEDIA_ERRORS[503]["description"] += " Database failures return 503 DATABASE_UNAVAILABLE."
