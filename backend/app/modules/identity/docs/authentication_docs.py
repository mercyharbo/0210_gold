from app.modules.identity.schemas.auth_responses import failure
from app.schemas.envelope import ApiFailure

AUTHENTICATION_RESPONSES = {
    400: failure(400, "INVALID_CODE", "Invalid, expired or used code; rejected provider request; invalid OAuth state."),
    401: failure(401, "UNAUTHENTICATED", "Missing, expired or revoked session; invalid credentials."),
    403: failure(403, "CSRF_REJECTED", "Untrusted origin, invalid CSRF token or unverified email."),
    409: failure(409, "ACCOUNT_EXISTS", "An account with these details already exists."),
    422: {"model": ApiFailure,
          "description": "Invalid fields; fieldErrors maps submitted field names to messages.",
          "content": {"application/json": {"example": {"success": False, "status": 422,
              "error": {"code": "VALIDATION_ERROR", "message": "The request contains invalid fields.",
                        "fieldErrors": {"email": ["Enter a valid email address."]}}}}}},
    429: failure(429, "AUTH_RATE_LIMITED", "Authentication provider rate limit; wait before retrying."),
    500: failure(500, "INTERNAL_SERVER_ERROR", "The request could not be completed."),
    503: failure(503, "AUTH_UNAVAILABLE", "Provider, encryption configuration or database unavailable."),
}

COOKIE_PROTOCOL = (
    "Uses a host-only HttpOnly fmluxe_session cookie, Path=/, SameSite=Lax; Secure outside development/test. "
    "No password, provider token or JWT is returned. Send cookies on later requests. "
    "All auth POSTs require GET /v1/auth/csrf first, its cookie, and X-CSRF-Token. "
    "Tokens expire in one hour and must be fetched again after login/logout. "
    "Browser origins must be explicitly allowed. Responses use Cache-Control: no-store. "
)

SESSION_EXAMPLE = {"success": True, "status": 200, "data": {
    "identity": {"id": "identity-example", "email": "customer@example.com", "name": "Ada James", "email_verified": True},
    "profile": {"id": "identity-example", "email": "customer@example.com", "name": "Ada James",
                "first_name": None, "last_name": None, "phone": None, "role": "customer",
                "created_at": "2026-11-22T10:00:00Z", "updated_at": "2026-11-22T10:00:00Z"},
    "expires_at": "2026-11-29T10:00:00Z"}, "message": None}


def success_example(data: dict, message: str | None = None):
    return {200: {"content": {"application/json": {"example": {
        "success": True, "status": 200, "data": data, "message": message}}}}}


def add_authentication_docs(schema: dict) -> dict:
    schema["components"].setdefault("securitySchemes", {})["CheckoutGuest"] = {
        "type": "apiKey", "in": "cookie", "name": "0210_checkout_guest",
        "description": "HttpOnly same-browser guest checkout cookie; mutations also require CSRF."}
    cookie_responses = {
        ("/v1/auth/password-reset/confirm", "post"): "Expires fmluxe_session and fmluxe_csrf when the current session belongs to the reset account.",
        ("/v1/checkout/guest-session", "post"): "Sets the 30-day host-only HttpOnly 0210_checkout_guest cookie; Secure in production.",
        ("/v1/auth/csrf", "get"): "Sets the HttpOnly fmluxe_csrf cookie; return the JSON token in X-CSRF-Token.",
        ("/v1/auth/login", "post"): "Sets or rotates the host-only HttpOnly fmluxe_session cookie.",
        ("/v1/auth/logout", "post"): "Expires the fmluxe_session cookie. Fetch a fresh CSRF token afterward.",
        ("/v1/auth/google/start", "post"): "Sets the HttpOnly fmluxe_oauth binding cookie for 600 seconds.",
    }
    for path, methods in schema["paths"].items():
        for method, operation in methods.items():
            if not isinstance(operation, dict):
                continue
            action = operation.get("operationId")
            if action == "signupCustomer":
                operation["requestBody"]["content"]["application/json"]["example"] = {
                    "name": "Ada James", "email": "customer@example.com", "password": "Example-only-42!"}
                responses = operation["responses"]
                responses["422"]["content"]["application/json"]["example"]["error"]["fieldErrors"] = {
                    "password": ["Include a special character."]}
                for status, code, message in [
                    (400, "AUTH_REQUEST_REJECTED", "Authentication request was rejected. Check your details."),
                    (403, "CSRF_REJECTED", "Fetch a CSRF token and send it with this request."),
                    (503, "AUTH_UNAVAILABLE", "Authentication is temporarily unavailable."),
                ]:
                    content = responses[str(status)]["content"]["application/json"]
                    content["example"] = failure(status, code, message)["content"]["application/json"]["example"]
            if action == "loginCustomer":
                operation["requestBody"]["content"]["application/json"]["example"] = {
                    "email": "customer@example.com", "password": "Example-only-42!"}
                for status, code, message in [
                    (401, "INVALID_CREDENTIALS", "Email or password is incorrect."),
                    (403, "EMAIL_NOT_VERIFIED", "Verify your email before signing in."),
                ]:
                    content = operation["responses"][str(status)]["content"]["application/json"]
                    content["example"] = failure(status, code, message)["content"]["application/json"]["example"]
            if action in {"requestEmailVerification", "confirmEmailVerification", "requestPasswordReset", "confirmPasswordReset"}:
                confirm = action in {"confirmEmailVerification", "confirmPasswordReset"}
                body = {"email": "customer@example.com"}
                responses = operation["responses"]
                if action == "confirmPasswordReset":
                    body["password"] = "New-example-password-42!"
                    responses["503"]["description"] = (
                        "AUTH_UNAVAILABLE or DATABASE_UNAVAILABLE. SESSION_REVOCATION_UNCONFIRMED means the password "
                        "may have changed but sign-out could not be confirmed. Contact support.")
                if confirm:
                    body["code"] = "012345"
                    responses["422"]["content"]["application/json"]["example"]["error"]["fieldErrors"] = {
                        "code": ["Enter the six-digit code from your email."]}
                else:
                    responses["422"]["content"]["application/json"]["example"]["error"]["fieldErrors"] = {
                        "email": ["Field required"]}
                operation["requestBody"]["content"]["application/json"]["example"] = body
                for status, code, message in [
                    (400, "CODE_EXPIRED", "The code has expired. Request another code.") if confirm else
                    (400, "AUTH_REQUEST_REJECTED", "Authentication request was rejected. Check your details."),
                    (403, "CSRF_REJECTED", "Fetch a CSRF token and send it with this request."),
                    (503, "AUTH_UNAVAILABLE", "Authentication is temporarily unavailable."),
                ]:
                    content = responses[str(status)]["content"]["application/json"]
                    content["example"] = failure(status, code, message)["content"]["application/json"]["example"]
            if action in {"loginCustomer", "signupCustomer", "requestEmailVerification", "confirmEmailVerification", "requestPasswordReset", "confirmPasswordReset"}:
                for parameter in operation.get("parameters", []):
                    if parameter["name"].lower() == "x-csrf-token":
                        parameter["required"] = True
                        parameter["schema"] = {"type": "string"}
            security = operation.get("security", [])
            public_csrf = path in {"/v1/cart/quote", "/v1/checkout/guest-session"}
            if method in {"post", "put", "patch", "delete"} and ({"BackendSession": []} in security or public_csrf):
                parameters = operation.setdefault("parameters", [])
                if not any(item.get("name", "").lower() == "x-csrf-token" for item in parameters):
                    parameters.append({"name": "X-CSRF-Token", "in": "header", "required": public_csrf,
                        "schema": {"type": "string"}, "description": "Required for public checkout calculations and guest/customer cookie mutations; obtain from GET /v1/auth/csrf. Not required with bearer-only customer authentication."})
            description = cookie_responses.get((path, method))
            if description:
                operation["responses"]["200"].setdefault("headers", {})["Set-Cookie"] = {
                    "schema": {"type": "string"}, "description": description}
    return schema
