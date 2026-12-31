from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from app.modules.customers.docs.account_examples import OWNED_REVIEW, REVIEW, REVIEW_BODY
from app.modules.checkout.docs.commerce_examples import ID
from app.modules.reviews.docs.review_docs import REVIEW_MESSAGES
from app.core.errors import AppError
from app.db.session import get_db_session
from app.main import create_app
from app.modules.customers.schemas.account import Page
from app.modules.reviews.schemas.reviews import OwnedReview, PublicReviewPage, ReviewBody, ReviewData
from app.modules.reviews.services import reviews
from app.modules.identity.services.identity import current_profile


@pytest.fixture
def api(monkeypatch):
    app = create_app()

    async def database():
        yield SimpleNamespace()

    async def customer():
        return SimpleNamespace(id="owner")

    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = customer
    services = {}
    for name, result in {"listing": {"items": [OWNED_REVIEW], "total": 1, "page": 1, "page_size": 24},
        "put": REVIEW, "remove": {"deleted": True}, "public_listing": {
            "items": [], "total": 0, "page": 1, "page_size": 24, "average_rating": None, "rating_count": 0}}.items():
        services[name] = AsyncMock(return_value=result)
        monkeypatch.setattr(reviews, name, services[name])
    with TestClient(app) as client:
        yield client, services


def test_public_read_is_anonymous_but_account_reads_and_writes_reject_guests(api):
    client, services = api
    client.app.dependency_overrides.pop(current_profile)
    client.cookies.set("0210_checkout_guest", "opaque-guest-cookie")
    response = client.get("/v1/catalog/products/gold-pendant/reviews")
    assert response.status_code == 200 and response.json()["data"]["average_rating"] is None
    assert response.json()["message"] == REVIEW_MESSAGES["listApprovedProductReviews"]
    assert client.get("/v1/account/reviews").status_code == 401
    assert client.put(f"/v1/account/reviews/{ID}", json=REVIEW_BODY).status_code == 401
    assert client.delete(f"/v1/account/reviews/{ID}").status_code == 401
    services["put"].assert_not_awaited()


def test_owned_routes_return_messages_product_ids_and_preserve_csrf(api):
    client, services = api
    for method, path, body, operation in [
        ("GET", "/v1/account/reviews", None, "listOwnedReviews"),
        ("PUT", f"/v1/account/reviews/{ID}", REVIEW_BODY, "writePurchasedProductReview"),
        ("DELETE", f"/v1/account/reviews/{ID}", None, "deleteOwnedProductReview"),
    ]:
        response = client.request(method, path, json=body) if body else client.request(method, path)
        assert response.status_code == 200
        assert response.json()["message"] == REVIEW_MESSAGES[operation]
    listing = client.get("/v1/account/reviews")
    assert listing.headers["cache-control"] == "private, no-store"
    assert listing.json()["data"]["items"] == [OWNED_REVIEW]
    assert services["listing"].await_args.kwargs["customer_id"] == "owner"
    assert services["put"].await_args.args[1:3] == ("owner", ID)
    client.app.dependency_overrides.pop(current_profile)
    client.cookies.set("fmluxe_session", "opaque-cookie")
    assert client.put(f"/v1/account/reviews/{ID}", json=REVIEW_BODY).status_code == 403
    assert client.delete(f"/v1/account/reviews/{ID}").status_code == 403


@pytest.mark.parametrize("body", [{"rating": 0, "comment": "Good"}, {"rating": 6, "comment": "Good"},
    {"rating": 1.5, "comment": "Good"}, {"rating": "5", "comment": "Good"},
    {"rating": 5, "comment": "   "}, {"rating": 5, "comment": "x" * 2001}])
def test_invalid_review_fields_do_not_start_writes(api, body):
    client, services = api
    result = client.put(f"/v1/account/reviews/{ID}", json=body)
    assert result.status_code == 422
    assert result.json()["error"]["fieldErrors"]
    services["put"].assert_not_awaited()


def test_swagger_examples_match_public_and_owned_contracts(api):
    client, _ = api
    schema = client.app.openapi()
    for path, method, model in [("/v1/account/reviews", "get", Page[OwnedReview]),
        ("/v1/account/reviews/{product_id}", "put", ReviewData),
        ("/v1/catalog/products/{slug}/reviews", "get", PublicReviewPage)]:
        operation = schema["paths"][path][method]
        example = operation["responses"]["200"]["content"]["application/json"]["example"]
        assert example["message"] == REVIEW_MESSAGES[operation["operationId"]]
        TypeAdapter(model).validate_python(example["data"])
    operation = schema["paths"]["/v1/account/reviews/{product_id}"]["put"]
    expected = operation["responses"]["422"]["content"]["application/json"]["example"]
    assert client.put(f"/v1/account/reviews/{ID}", json={**REVIEW_BODY, "rating": 0}).json() == expected


@pytest.mark.asyncio
async def test_non_purchaser_check_is_for_exact_account_product_and_paid_order(monkeypatch):
    monkeypatch.setattr(reviews, "advisory", AsyncMock())
    session = SimpleNamespace(get=AsyncMock(return_value=object()), scalar=AsyncMock(return_value=None))
    with pytest.raises(AppError) as failure:
        await reviews.put(session, "owner", ID, ReviewBody(**REVIEW_BODY))
    assert failure.value.code == "PURCHASE_REQUIRED"
    params = session.scalar.await_args.args[0].compile().params
    assert all(value in params.values() for value in ["owner", ID, "paid"])


@pytest.mark.asyncio
async def test_eligible_edit_requires_moderation_and_identical_retry_preserves_it(monkeypatch):
    monkeypatch.setattr(reviews, "advisory", AsyncMock())
    monkeypatch.setattr(reviews, "admins", AsyncMock())
    row = SimpleNamespace(**{**REVIEW, "rating": 4, "status": "approved", "revision": 1,
        "moderation_note": "private", "moderated_by": "admin"})
    session = SimpleNamespace(get=AsyncMock(return_value=object()), scalar=AsyncMock(side_effect=[ID, row]),
        flush=AsyncMock(), commit=AsyncMock(), refresh=AsyncMock())
    saved = await reviews.put(session, "owner", ID, ReviewBody(**REVIEW_BODY))
    assert saved.status == "pending" and row.moderation_note is None
    assert row.moderated_by is None and row.revision == 2
    session.scalar.side_effect = [ID, row]
    row.status = "approved"
    saved = await reviews.put(session, "owner", ID, ReviewBody(**REVIEW_BODY))
    assert saved.status == "approved"
    session.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_public_list_exposes_only_approved_reviews_and_safe_author_names():
    row = SimpleNamespace(**{**REVIEW, "customer_id": "owner", "status": "approved"})
    author = SimpleNamespace(id="owner", first_name="private@example.invalid")
    session = SimpleNamespace(scalar=AsyncMock(side_effect=[SimpleNamespace(id=ID), Decimal(5), 1]),
        scalars=AsyncMock(side_effect=[SimpleNamespace(all=lambda: [row]), SimpleNamespace(all=lambda: [author])]))
    result = await reviews.public_listing(session, "gold-pendant", 1, 24)
    assert result["average_rating"] == "5.00" and result["items"][0].author_name == "Customer"
    assert "customer_id" not in result["items"][0].model_dump()
    assert "moderation_note" not in result["items"][0].model_dump()
    query = session.scalars.await_args_list[0].args[0]
    assert "approved" in query.compile().params.values()


@pytest.mark.asyncio
async def test_delete_is_owner_scoped_and_idempotent(monkeypatch):
    monkeypatch.setattr(reviews, "advisory", AsyncMock())
    session = SimpleNamespace(scalar=AsyncMock(return_value=None), commit=AsyncMock())
    assert await reviews.remove(session, "owner", ID) == {"deleted": True}
    params = session.scalar.await_args.args[0].compile().params
    assert "owner" in params.values() and ID in params.values()


@pytest.mark.asyncio
async def test_paid_purchaser_can_create_a_pending_review(monkeypatch):
    monkeypatch.setattr(reviews, "advisory", AsyncMock())
    monkeypatch.setattr(reviews, "admins", AsyncMock())
    added = []

    async def flush():
        added[0].id = ID
        added[0].created_at = added[0].updated_at = datetime(2026, 12, 3, tzinfo=timezone.utc)

    session = SimpleNamespace(get=AsyncMock(return_value=object()), scalar=AsyncMock(side_effect=[ID, None]),
        add=added.append, flush=flush, commit=AsyncMock(), refresh=AsyncMock())
    saved = await reviews.put(session, "owner", ID, ReviewBody(**REVIEW_BODY))
    assert saved.status == "pending" and saved.product_id == ID and saved.verified_purchase
    assert added[0].customer_id == "owner"
    session.commit.assert_awaited_once()
