"""Isolated checkout checks: no database connection or payment-provider request."""
import hashlib
from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi import Response
from pydantic import ValidationError
from starlette.requests import Request

from app.core.errors import AppError
from app.modules.orders.models.commerce import Order
from app.modules.checkout.schemas.checkout import CartQuoteBody, QuoteBody
from app.modules.checkout.services import checkout_owner as access
from app.modules.checkout.services import checkout_verification as verification
from app.modules.checkout.services import quotes
from app.modules.orders.services.commerce_common import now
from app.modules.payments.services.payment_attempts import return_url

ID = "00000000-0000-4000-8000-000000000001"
ITEMS = [{"product_id": ID, "quantity": 2}]
SHIPPING = {"name": "Example Customer", "phone": "08012345678", "address": "12 Example Road",
            "country": "Nigeria", "state": "Lagos", "local_area": "Ikeja"}


def request(cookie="", method="POST"):
    return Request({"type": "http", "method": method, "path": "/v1/checkout/guest-session",
                    "headers": [(b"cookie", cookie.encode())], "client": ("127.0.0.1", 1234)})


@pytest.mark.parametrize("owner", [None, "", access.CheckoutOwner(None, None), access.CheckoutOwner("a", "b")])
def test_missing_or_ambiguous_owner_never_becomes_unscoped(owner):
    with pytest.raises(AppError) as error:
        access.owner_filter(Order, owner)
    assert error.value.status_code == 401


def test_guest_and_account_filters_are_distinct():
    guest = access.owner_filter(Order, access.CheckoutOwner(None, "guest-id"))
    account = access.owner_filter(Order, access.CheckoutOwner("account-id", None))
    assert "guest_session_id" in str(guest)
    assert "customer_id" in str(account)


def test_guest_email_and_no_client_money_contract():
    with pytest.raises(ValidationError) as error:
        QuoteBody(items=ITEMS, shipping=SHIPPING, checkout_type="guest")
    assert error.value.errors()[0]["loc"] == ("email",)
    QuoteBody(items=ITEMS, shipping=SHIPPING, checkout_type="guest", email="guest@example.invalid")
    for extra in ({"total": 1}, {"delivery": 0}, {"subtotal": 3}):
        with pytest.raises(ValidationError):
            CartQuoteBody(items=ITEMS, **extra)


@pytest.mark.asyncio
async def test_guest_secret_is_hash_only_and_cookie_is_http_only(monkeypatch):
    monkeypatch.setattr(access, "validate_csrf", lambda _: None)
    monkeypatch.setattr(access, "guest_session", AsyncMock(return_value=None))
    monkeypatch.setattr(access, "advisory", AsyncMock())
    rows = []
    session = SimpleNamespace(scalar=AsyncMock(return_value=0), add=rows.append, commit=AsyncMock())
    response = Response()
    result = await access.start_guest_session(session, request(), response)
    cookie = response.headers["set-cookie"]
    token = cookie.split(";", 1)[0].split("=", 1)[1]
    assert rows[0].token_hash == hashlib.sha256(token.encode()).hexdigest()
    assert token not in str(result) and set(result) == {"expires_at"}
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie and "Max-Age=2592000" in cookie
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.asyncio
async def test_guest_reuse_expiry_and_csrf(monkeypatch):
    existing = SimpleNamespace(id=ID, expires_at=now() + timedelta(days=1))
    monkeypatch.setattr(access, "validate_csrf", lambda _: None)
    monkeypatch.setattr(access, "guest_session", AsyncMock(return_value=existing))
    session = SimpleNamespace(commit=AsyncMock())
    assert await access.start_guest_session(session, request(), Response()) == {"expires_at": existing.expires_at}
    session.commit.assert_not_awaited()
    monkeypatch.setattr(access, "guest_session", AsyncMock(return_value=None))
    with pytest.raises(AppError) as error:
        await access.checkout_owner(session, request(), "guest")
    assert error.value.code == "GUEST_ACCESS_EXPIRED"
    monkeypatch.undo()
    with pytest.raises(AppError) as error:
        await access.checkout_owner(session, request(), "guest")
    assert error.value.code == "CSRF_REJECTED"


@pytest.mark.asyncio
async def test_cart_prices_on_server_and_leaves_delivery_unknown(monkeypatch):
    product = SimpleNamespace(availability_mode="owned_stock", id=ID, category_id="category", status="active", name="Ring", slug="ring", stock=10,
                              uses_gold_options=False, sku=None)
    results = [[SimpleNamespace(id="category", is_active=True)], [], []]
    session = SimpleNamespace(scalars=AsyncMock(side_effect=[SimpleNamespace(all=lambda rows=rows: rows) for rows in results]))
    monkeypatch.setattr(quotes, "held_quantity", AsyncMock(return_value=0))
    monkeypatch.setattr(quotes, "calculate_price", lambda *args: SimpleNamespace(available=True, amount=Decimal("123.45")))
    data, _ = await quotes.price_cart(session, CartQuoteBody(items=ITEMS), {ID: product})
    assert data["subtotal"] == "246.90" and data["items"][0]["line_total"] == "246.90"
    assert data["total"] is None and data["delivery"] is None
    assert data["items"][0]["sku"] is None


@pytest.mark.asyncio
async def test_verification_checks_ownership_before_provider_and_rate_limits(monkeypatch):
    session = SimpleNamespace(scalar=AsyncMock(), commit=AsyncMock())
    monkeypatch.setattr(verification, "reconcile", AsyncMock())
    monkeypatch.setattr(verification, "owned_order", AsyncMock(side_effect=AppError(code="ORDER_NOT_FOUND", message="Not found", status_code=404)))
    with pytest.raises(AppError):
        await verification.verify_owned_payment(session, ID, access.CheckoutOwner(None, "guest"))
    verification.reconcile.assert_not_awaited()
    monkeypatch.setattr(verification, "owned_order", AsyncMock(return_value=SimpleNamespace(status="awaiting_payment", last_verification_at=now())))
    with pytest.raises(AppError) as error:
        await verification.verify_owned_payment(session, ID, access.CheckoutOwner(None, "guest"))
    assert error.value.status_code == 429
    verification.reconcile.assert_not_awaited()


def test_provider_return_only_contains_opaque_order_and_owner_type():
    url = return_url("https://shop.example/payment-status", SimpleNamespace(id=ID, guest_session_id="guest"))
    assert url == f"https://shop.example/payment-status?order_id={ID}&checkout_type=guest"
    assert "email" not in url and "paid" not in url
