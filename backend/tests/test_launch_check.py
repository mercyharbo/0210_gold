from cryptography.fernet import Fernet

from app.core.config import Settings
from app import launch_check


def sandbox():
    origin = "https://shop.example"
    return Settings(_env_file=None, app_env="production", auth_frontend_url=origin, cors_origins=origin,
                    auth_public_api_url=origin + "/api", auth_session_encryption_key=Fernet.generate_key().decode(),
                    neon_auth_base_url=origin, neon_auth_jwks_url=origin + "/keys",
                    database_url="postgresql://localhost/test", bachs_api_key="sk_sandbox_fixture",
                    bachs_organization_id="fixture", bachs_webhook_secret="secret-fixture",
                    bachs_success_url=origin + "/order-success", bachs_cancel_url=origin + "/checkout",
                    order_email_enabled=False)


def test_public_sandbox_check_is_offline_and_redacted(monkeypatch, capsys):
    settings = sandbox()
    monkeypatch.setattr(launch_check, "get_settings", lambda: settings)
    assert launch_check.main() == 0
    report = capsys.readouterr().out
    assert "Manual order updates required" in report
    assert "fixture" not in report and settings.auth_session_encryption_key not in report
    settings.order_email_enabled = True
    settings.resend_api_key = None
    assert launch_check.main() == 1


def test_mismatched_configuration_is_flagged():
    for key, value in {
        "bachs_api_key": "other", "bachs_cancel_url": "https://elsewhere.example/checkout",
        "cors_origins": "https://shop.example,http://localhost:4000", "auth_session_encryption_key": "bad",
        "app_env": "development", "bachs_webhook_secret": None,
    }.items():
        assert not all(launch_check.checks(sandbox().model_copy(update={key: value})).values())
    for origin in ["https://127.0.0.1", "https://shop.local", "https://user@shop.example", "http://shop.example"]:
        assert not launch_check.storefront_origin(origin)
