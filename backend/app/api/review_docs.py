from app.schemas.envelope import ApiFailure

REVIEW_MESSAGES = {
    "getProductReviewEligibility": "Review eligibility checked.",
    "listOwnedReviews": "Your reviews loaded.",
    "writePurchasedProductReview": "Your review has been saved.",
    "deleteOwnedProductReview": "Review removed.",
    "listApprovedProductReviews": "Product reviews loaded.",
    "listModerationReviews": "Reviews loaded.",
    "moderateProductReview": "Review moderation saved.",
    "bulkModerateProductReviews": "Review moderation saved.",
}

REVIEW_NOT_FOUND = {"model": ApiFailure, "description": "One or more review UUIDs do not exist; no moderation changes are saved.",
    "content": {"application/json": {"example": {
        "success": False, "status": 404, "error": {"code": "REVIEW_NOT_FOUND",
            "message": "One or more reviews were not found."},
    }}}}

PURCHASE_REQUIRED = {"model": ApiFailure, "description":
    "A verified account with a paid account-owned order containing this product is required. Guest purchases do not grant review eligibility.",
    "content": {"application/json": {"example": {
        "success": False, "status": 403, "error": {"code": "PURCHASE_REQUIRED",
            "message": "A paid order containing this product is required."},
    }}}}

REVIEW_VALIDATION = {"model": ApiFailure, "description": "Invalid review rating or comment; see inline field errors.",
    "content": {"application/json": {"example": {
        "success": False, "status": 422, "error": {"code": "VALIDATION_ERROR",
            "message": "The request contains invalid fields.",
            "fieldErrors": {"rating": ["Input should be greater than or equal to 1"]}},
    }}}}


def eligibility_error(status, code, message, **details):
    return {"model": ApiFailure, "description": message, "content": {"application/json": {"example": {
        "success": False, "status": status, "error": {"code": code, "message": message, **details},
    }}}}


ELIGIBILITY_ERRORS = {
    401: eligibility_error(401, "UNAUTHENTICATED", "Sign in to continue."),
    403: eligibility_error(403, "EMAIL_NOT_VERIFIED", "Verify your email before continuing."),
    404: eligibility_error(404, "PRODUCT_NOT_FOUND", "Product was not found."),
    409: eligibility_error(409, "PROFILE_NOT_INITIALIZED", "Initialize your profile to continue."),
    422: eligibility_error(422, "VALIDATION_ERROR", "The request contains invalid fields.",
                           fieldErrors={"path.product_id": ["Input should be a valid UUID, invalid length: found 3"]}),
    503: eligibility_error(503, "DATABASE_NOT_CONFIGURED", "This service is temporarily unavailable. Please contact support."),
}
