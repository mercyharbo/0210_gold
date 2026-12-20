"""Bound work before reading JSON. Trust only the server-resolved transport peer."""
from time import monotonic

from starlette.datastructures import MutableHeaders
from starlette.exceptions import HTTPException
from starlette.responses import JSONResponse

from app.core.logging import get_logger
from app.schemas.envelope import ApiFailure, ErrorDetail

logger = get_logger(__name__)
MAX_BODY = 1024 * 1024
LIMITS = {"auth": 120, "read": 1200, "write": 300}
MESSAGES = {413: ("REQUEST_TOO_LARGE", "Request body exceeds 1 MiB."),
            429: ("RATE_LIMITED", "Too many requests. Please wait before trying again.")}


def rejected(status, wait=None):
    code, message = MESSAGES[status]
    failure = ApiFailure(status=status, error=ErrorDetail(code=code, message=message))
    headers = {"Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff"}
    if wait:
        headers["Retry-After"] = str(wait)
    return JSONResponse(failure.model_dump(by_alias=True, exclude_none=True), status, headers=headers)


class PeerBudget:
    """One synchronous check on the worker event loop, no background cleanup job."""

    def __init__(self):
        self.minute = -1
        self.counts = {}

    def retry_after(self, peer, group):
        now = int(monotonic())
        if now // 60 != self.minute:
            self.minute = now // 60
            self.counts.clear()
        key = (peer, group)
        if key not in self.counts and len(self.counts) >= 32768:
            return 60 - now % 60
        self.counts[key] = self.counts.get(key, 0) + 1
        if self.counts[key] > LIMITS[group]:
            if self.counts[key] == LIMITS[group] + 1:
                logger.warning("security peer_limit group=%s", group)
            return 60 - now % 60
        return None


class RequestLimits:
    def __init__(self, app, prefix):
        self.app = app
        self.prefix = prefix + "/"
        self.budget = PeerBudget()

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not scope["path"].startswith(self.prefix) or scope["method"] == "OPTIONS":
            return await self.app(scope, receive, send)
        path = scope["path"][len(self.prefix):]
        read = scope["method"] in {"GET", "HEAD"}
        group = "read" if read else "auth" if path.startswith("auth/") else "write"
        # Signed provider events have their own streaming cap and durable replay protection.
        if path.rstrip("/") != "webhooks/bachs":
            peer = (scope.get("client") or ("unknown",))[0]
            wait = self.budget.retry_after(peer, group)
            if wait:
                return await rejected(429, wait)(scope, receive, send)

        received = 0

        async def bounded_receive():
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > MAX_BODY:
                raise HTTPException(413)
            return message

        async def protect(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Content-Type-Options"] = "nosniff"
                private = path.split("/", 1)[0] in {"auth", "account", "admin", "checkout", "orders", "cart"}
                credentials = any(k in (b"authorization", b"cookie") for k, _ in scope["headers"])
                if private or credentials or not read or message["status"] >= 400:
                    if "no-store" not in headers.get("Cache-Control", "").lower().split(", "):
                        headers["Cache-Control"] = "no-store"
                    headers["Referrer-Policy"] = "no-referrer"
                if message["status"] in {401, 403, 429}:
                    route = scope.get("route")
                    logger.info("security decision operation=%s status=%d", getattr(route, "operation_id", None),
                                message["status"])
            await send(message)

        await self.app(scope, bounded_receive, protect)
