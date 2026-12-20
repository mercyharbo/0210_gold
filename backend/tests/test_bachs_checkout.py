"""Mocked payment boundary tests; no provider, customer or database mutations."""
from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from bachs import BachsApiError, BachsConfigError, BachsTimeoutError

from app.main import app
from app.integrations import bachs_provider
from app.modules.payments.services import payment_attempts
from app.integrations.bachs_failures import ProviderFailure, provider_failure, validate_return_urls
from app.modules.checkout.services.checkout_owner import CheckoutOwner
from app.modules.orders.services.commerce_common import now


@pytest.mark.parametrize("url", ["http://localhost:4000/payment-status", "https://127.0.0.1/test", "https://10.0.0.1/test", "https://name:secret@shop.example/test"])
def test_local_private_or_credential_return_urls_fail_before_payment(url):
    with pytest.raises(ProviderFailure) as error:
        validate_return_urls({"success_url": url})
    assert error.value.code == "PAYMENT_RETURN_URL_INVALID" and not error.value.unknown


def test_public_return_url_is_valid():
    validate_return_urls({"success_url": "https://zero210-gold.vercel.app/payment-status", "cancel_url": "https://zero210-gold.vercel.app/checkout"})


def test_safe_diagnostics_preserve_codes_without_logging_bodies_or_credentials(caplog):
    error = BachsApiError(401, {"error_code": "INVALID_API_KEY", "detail": "secret sk_sandbox_private person@example.invalid"}, request_id="req-example")
    failure = provider_failure(error)
    assert failure.code == "PAYMENT_PROVIDER_AUTH_FAILED" and not failure.unknown
    assert "INVALID_API_KEY" in caplog.text and "req-example" in caplog.text
    assert "sk_sandbox_private" not in caplog.text and "person@" not in caplog.text
    assert "person@" not in failure.message and "sk_" not in failure.message


def test_unknown_outcomes_and_local_config_are_classified_differently():
    assert provider_failure(BachsTimeoutError("timeout", True)).unknown
    assert provider_failure(BachsApiError(503, {}, outcome_unknown=True)).unknown
    failure = provider_failure(BachsConfigError("bad local request"))
    assert not failure.unknown and failure.code == "PAYMENT_PROVIDER_CONFIG_INVALID"
    assert provider_failure(BachsApiError(429, {})).code == "PAYMENT_PROVIDER_RATE_LIMITED"


@pytest.mark.asyncio
async def test_an_unresolved_attempt_reuses_its_provider_key_even_if_browser_key_was_lost(monkeypatch):
    moment = now()
    order = SimpleNamespace(id="order", status="awaiting_payment", expires_at=moment + timedelta(minutes=20))
    attempt = SimpleNamespace(id="attempt", status="unknown", checkout_id=None, checkout_url=None,
        expires_at=order.expires_at, provider_request={"reference": "attempt"})
    session = SimpleNamespace(scalar=AsyncMock(side_effect=[None, attempt, attempt]),
        commit=AsyncMock(), add=lambda _: None)
    monkeypatch.setattr(bachs_provider, "configured", lambda: None)
    monkeypatch.setattr(payment_attempts, "owned_order", AsyncMock(return_value=order))
    monkeypatch.setattr(payment_attempts, "advisory", AsyncMock())
    monkeypatch.setattr(bachs_provider, "create_session", AsyncMock(return_value={
        "checkout_id": "known-session", "checkout_url": "https://sandbox-checkout.bachs.io/c/test",
        "expires_at": (moment + timedelta(minutes=10)).isoformat()}))
    result = await payment_attempts.initiate(session, "order", CheckoutOwner(None, "guest"), "new-browser-key")
    assert result.id == "attempt" and result.status == "pending"
    bachs_provider.create_session.assert_awaited_once_with(attempt.provider_request, "fm-luxe-attempt")


def test_payment_docs_include_safe_failure_examples():
    operation = app.openapi()["paths"]["/v1/orders/{identifier}/payment-attempts"]["post"]
    examples = operation["responses"]["503"]["content"]["application/json"]["examples"]
    assert examples["PAYMENT_RETURN_URL_INVALID"]["value"]["error"]["message"].startswith("Payment return URLs")
    assert "PAYMENT_OUTCOME_UNKNOWN" in examples and "PAYMENT_PROVIDER_AUTH_FAILED" in examples
