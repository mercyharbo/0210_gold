"""Offline configuration checks for a public sandbox. Never log setting values."""
from urllib.parse import urlsplit

from cryptography.fernet import Fernet
from pydantic import ValidationError

from app.core.config import Settings, get_settings
from app.modules.notifications.services.delivery import mailbox


def storefront_origin(value: str) -> bool:
    try:
        url = urlsplit(value)
        host = url.hostname or ""
        return (value == f"https://{host}" and "." in host and
                not host.endswith((".local", ".localhost", ".internal")) and
                all(label and label.replace("-", "").isalnum() for label in host.split(".")) and
                not host.split(".")[-1].isdigit())
    except ValueError:
        return False


def checks(settings: Settings) -> dict[str, bool]:
    origin = settings.auth_frontend_url
    try:
        Fernet((settings.auth_session_encryption_key or "").encode())
        session_key = True
    except (ValueError, TypeError):
        session_key = False

    return {
        "Production cookies": settings.app_env == "production" and settings.auth_secure_cookies,
        "Session key format": session_key,
        "Storefront HTTPS origin": storefront_origin(origin),
        "Only storefront in CORS": settings.cors_origin_list == [origin],
        "Same-origin API callback": settings.auth_public_api_url == origin + "/api",
        "Auth provider configured": bool(settings.neon_auth_base_url and settings.neon_auth_jwks_url),
        "Database configured": bool(settings.database_url),
        "Bachs sandbox credentials": bool((settings.bachs_api_key or "").startswith("sk_sandbox_")
                                          and settings.bachs_organization_id),
        "Webhook secret configured": bool(settings.bachs_webhook_secret),
        "Payment return destinations": (settings.bachs_success_url == origin + "/order-success" and
                                         settings.bachs_cancel_url == origin + "/checkout"),
        "Email disabled or sender settings present": not settings.order_email_enabled or bool(
            settings.resend_api_key and mailbox(settings.order_email_from) and mailbox(settings.order_email_admin)
        ),
    }


def main():
    try:
        settings = get_settings()
    except ValidationError:
        raise SystemExit("Invalid settings. Check field formats privately.") from None
    results = checks(settings)
    for label, passed in results.items():
        print("OK" if passed else "CHECK", label)
    if not settings.order_email_enabled:
        print("Manual order updates required. Transactional email is off.")
    print("Configuration only. Provider connectivity, email delivery and live payments are unverified.")
    return int(not all(results.values()))


if __name__ == "__main__":
    raise SystemExit(main())
