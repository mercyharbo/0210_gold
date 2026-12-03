"""Safe provider diagnostics and customer messages; never log provider bodies."""
import re
from ipaddress import ip_address
from urllib.parse import urlsplit

from bachs import BachsApiError, BachsConfigError
from app.core.logging import get_logger

logger = get_logger(__name__)


class ProviderFailure(Exception):
    def __init__(self, unknown, code=None, message=None):
        self.unknown = unknown
        self.code = code or ("PAYMENT_OUTCOME_UNKNOWN" if unknown else "PAYMENT_START_FAILED")
        self.message = message or (
            "We could not confirm whether payment checkout started. Please continue this payment to check."
            if unknown else "Payment checkout is temporarily unavailable. Please try again or contact support.")


def validate_return_urls(payload):
    for name in ("success_url", "cancel_url"):
        value = payload.get(name)
        if value is None and name == "cancel_url":
            continue
        try:
            url = urlsplit(value or "")
            host = url.hostname or ""
            try:
                private = not ip_address(host).is_global
            except ValueError:
                private = host == "localhost" or host.endswith((".localhost", ".local")) or "." not in host
            valid = url.scheme == "https" and host and not private and not url.username and not url.password
        except (ValueError, TypeError):
            valid = False
        if not valid:
            raise ProviderFailure(False, "PAYMENT_RETURN_URL_INVALID",
                "Payment return URLs must use a public HTTPS website. Localhost is not supported by Bachs.")


def safe_identifier(value):
    if not isinstance(value, str) or value.startswith(("sk_", "whsec_", "Bearer")):
        return None
    return value if re.fullmatch(r"[A-Za-z0-9_.:-]{1,100}", value) else None


def provider_failure(error):
    unknown = getattr(error, "outcome_unknown", not isinstance(error, (BachsApiError, BachsConfigError)))
    status = getattr(error, "status_code", None)
    code = safe_identifier(getattr(error, "error_code", None))
    request_id = safe_identifier(getattr(error, "request_id", None))
    logger.warning("Bachs checkout rejected status=%s code=%s request_id=%s outcome_unknown=%s",
                   status, code, request_id, unknown)
    if unknown:
        return ProviderFailure(True)
    if status in (401, 403):
        return ProviderFailure(False, "PAYMENT_PROVIDER_AUTH_FAILED",
            "Payment checkout is unavailable because the provider could not authorize this store. Contact support.")
    if status == 429:
        return ProviderFailure(False, "PAYMENT_PROVIDER_RATE_LIMITED",
            "The payment provider is busy. Please wait a moment before trying again.")
    if isinstance(error, BachsConfigError):
        return ProviderFailure(False, "PAYMENT_PROVIDER_CONFIG_INVALID",
            "Payment checkout is not configured correctly. Please contact support.")
    return ProviderFailure(False)
