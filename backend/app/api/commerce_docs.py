from app.schemas.envelope import ApiFailure

RESPONSES = {
    status: {"model": ApiFailure, "description": message, "content": {"application/json": {"example": {
        "success": False, "status": status, "error": {"code": code, "message": message},
    }}}}
    for status, code, message in [
        (400, "INVALID_WEBHOOK", "Webhook signature, timestamp or payload is invalid."),
        (401, "UNAUTHENTICATED", "Valid customer authentication or same-browser guest access is required."),
        (403, "FORBIDDEN", "Email verification or administrator access is required."),
        (404, "ORDER_NOT_FOUND", "The requested resource was not found or does not belong to this customer."),
        (409, "ORDER_CONFLICT", "Quote, stock, idempotency key or order state conflicts with the request."),
        (413, "WEBHOOK_TOO_LARGE", "Webhook body exceeds 256 KiB."),
        (422, "VALIDATION_ERROR", "Invalid fields; see error.fieldErrors."),
        (500, "INTERNAL_SERVER_ERROR", "The request could not be completed."),
        (503, "DEPENDENCY_UNAVAILABLE", "Database or payment provider is unavailable or not configured."),
        (429, "CHECKOUT_RATE_LIMITED", "Too many requests. Please wait before trying again."),
    ]
}
RESPONSES[422]["content"]["application/json"]["example"]["error"]["fieldErrors"] = {
    "items.0.quantity": ["Quantity must be a positive whole number."]}

CANCELLATION_CONFLICT = {"model": ApiFailure,
    "description": "Only an owned awaiting-payment order with no payment activity, or exclusively definitively failed initiations without checkout sessions, can be cancelled. Payment state is rechecked under order and payment locks.",
    "content": {"application/json": {"examples": {
        code: {"value": {"success": False, "status": 409, "error": {"code": code, "message": message}}}
        for code, message in [
            ("ORDER_NOT_CANCELLABLE", "A paid order or payment under review cannot be cancelled here."),
            ("PAYMENT_CONFIRMATION_PENDING", "Your payment may already be in progress. Please wait or contact support before changing this order."),
        ]
    }}}}

PAYMENT_START_FAILURE = {"model": ApiFailure,
    "description": "Payment provider or configuration failure. Unknown outcomes retain the original attempt and provider idempotency key. Provider details are sanitized; raw bodies and credentials are never returned.",
    "content": {"application/json": {"examples": {
        code: {"value": {"success": False, "status": 503, "error": {"code": code, "message": message}}}
        for code, message in [
            ("PAYMENT_RETURN_URL_INVALID", "Payment return URLs must use a public HTTPS website. Localhost is not supported by Bachs."),
            ("PAYMENT_PROVIDER_AUTH_FAILED", "Payment checkout is unavailable because the provider could not authorize this store. Contact support."),
            ("PAYMENT_PROVIDER_RATE_LIMITED", "The payment provider is busy. Please wait a moment before trying again."),
            ("PAYMENT_PROVIDER_CONFIG_INVALID", "Payment checkout is not configured correctly. Please contact support."),
            ("PAYMENT_OUTCOME_UNKNOWN", "We could not confirm whether payment checkout started. Please continue this payment to check."),
            ("PAYMENT_START_FAILED", "Payment checkout is temporarily unavailable. Please try again or contact support."),
        ]
    }}}}
