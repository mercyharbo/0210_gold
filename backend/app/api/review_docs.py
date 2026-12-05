from app.schemas.envelope import ApiFailure

REVIEW_MESSAGES = {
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
