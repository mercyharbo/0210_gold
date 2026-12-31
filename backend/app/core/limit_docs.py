from app.core.request_limits import LIMITS, MESSAGES
from app.modules.identity.security.throttle import ATTEMPTS, MESSAGE, WINDOW

ACTIONS = {"login": "login", "signup": "signup", "password-reset/request": "send_reset",
           "password-reset/confirm": "reset", "email-verification/request": "send_verification",
           "email-verification/confirm": "verify"}


def limit_response(status):
    code, message = MESSAGES[status]
    return {"description": message, "content": {"application/json": {
        "schema": {"$ref": "#/components/schemas/ApiFailure"},
        "example": {"success": False, "status": status, "error": {"code": code, "message": message}}}}}


def document_limits(schema, prefix):
    for path, operations in schema["paths"].items():
        if not path.startswith(prefix + "/") or path.endswith("/webhooks/bachs"):
            continue
        for method, operation in operations.items():
            if method not in {"get", "post", "put", "patch", "delete"}:
                continue
            responses = operation["responses"]
            if "requestBody" in operation:
                responses["413"] = limit_response(413)
            auth = path.startswith(prefix + "/auth/")
            group = "read" if method == "get" else "auth" if auth else "write"
            limit = limit_response(429)
            limit["description"] = f"Shared {group} budget of {LIMITS[group]} requests per peer per worker per minute."
            limit["headers"] = {"Retry-After": {"description": "Seconds to wait for local limits.",
                                               "schema": {"type": "integer", "minimum": 1}}}
            action = ACTIONS.get(path.removeprefix(prefix + "/auth/"))
            if auth:
                limit["description"] += " Provider limits may also apply."
            if auth and action:
                limit["description"] += f" Also {ATTEMPTS[action]} attempts per email per {WINDOW}s across workers."
                limit["headers"]["Retry-After"]["description"] = (
                    "Remaining seconds rounded up for local limits. A blocked attempt does not restart the window. "
                    "Provider limits may omit this header.")
                limit["headers"]["Retry-After"]["example"] = 42
                limit["content"]["application/json"]["example"]["error"] = {"code": "AUTH_RATE_LIMITED", "message": MESSAGE}
            responses["429"] = limit
    return schema
