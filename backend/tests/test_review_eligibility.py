from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app.modules.customers.docs.account_examples import PROFILE, REVIEW
from app.core.errors import AppError
from app.db.session import get_db_session
from app.main import create_app
from app.modules.customers.models.account import Review
from app.modules.orders.models.commerce import Order, OrderItem
from app.modules.identity.models.profile import Profile
from app.modules.reviews.services import reviews
from app.modules.identity.services.identity import current_profile
from gold_harness import fixture, PRODUCT, NOW


def test_private_eligibility_contract(monkeypatch):
    app = create_app()
    app.dependency_overrides[get_db_session] = lambda: object()
    operation = app.openapi()["paths"]["/v1/account/reviews/{product_id}/eligibility"]["get"]
    assert operation["security"]

    def example(status):
        return operation["responses"][str(status)]["content"]["application/json"]["example"]

    path = f"/v1/account/reviews/{REVIEW['product_id']}/eligibility"
    with TestClient(app) as client:
        assert client.get(path).json() == example(401)
        app.dependency_overrides[current_profile] = lambda: SimpleNamespace(id=PROFILE["id"])
        read = AsyncMock(return_value={"account_id": PROFILE["id"], "product_id": REVIEW["product_id"],
                                       "eligible": True, "review": REVIEW})
        monkeypatch.setattr(reviews, "eligibility", read)
        response = client.get(path)
        assert response.headers["cache-control"] == "private, no-store"
        assert response.json() == example(200)
        assert read.await_args.args[1:] == (PROFILE["id"], REVIEW["product_id"])
        assert client.get("/v1/account/reviews/abc/eligibility").json() == example(422)
        read.side_effect = AppError(code="PRODUCT_NOT_FOUND", message="Product was not found.", status_code=404)
        assert client.get(path).json() == example(404)


@pytest.mark.asyncio
async def test_only_paid_account_purchases_unlock_own_review():
    engine, db, session, product = fixture()
    try:
        product.status = "active"
        for key in ("owner", "other"):
            db.add(Profile(id=key, name=key, email=f"{key}@example.com", role="customer"))
        db.commit()

        async def check():
            return await reviews.eligibility(session, "owner", PRODUCT)

        assert not (await check())["eligible"]
        with pytest.raises(AppError) as error:
            await reviews.eligibility(session, "owner", "missing")
        assert error.value.code == "PRODUCT_NOT_FOUND"
        for i, key in enumerate((None, "other", "owner")):
            order = Order(customer_id=key, guest_session_id=None if key else "guest",
                          quote_id=str(i), request_key=str(i), request_hash="hash",
                          customer_email="owner@example.com", shipping={}, subtotal=100, delivery=0,
                          total=100, expires_at=NOW, status="paid" if key != "owner" else "awaiting_payment")
            db.add(order)
            db.flush()
            item = OrderItem(order_id=order.id, product_id=PRODUCT, quantity=1, unit_price=100, position=0, snapshot={})
            db.add(item)
        db.add(Review(customer_id="other", product_id=PRODUCT, status="pending", rating=3, comment="Other"))
        db.commit()
        for status in ("awaiting_payment", "payment_review", "expired", "cancelled"):
            order.status = status
            db.commit()
            assert not (await check())["eligible"]
        order.status = "paid"
        item.product_id = None
        db.commit()
        assert not (await check())["eligible"]
        item.product_id = PRODUCT
        db.commit()
        result = await check()
        assert result["eligible"] and result["review"] is None
        own = Review(customer_id="owner", product_id=PRODUCT, status="pending", rating=5,
                     comment="Mine", moderation_note="Private")
        db.add(own)
        for status in ("pending", "rejected", "approved"):
            own.status = status
            db.commit()
            record = (await check())["review"]
            assert record.comment == "Mine" and record.status == status
            assert "moderation_note" not in record.model_dump()
            public = await reviews.public_listing(session, product.slug, 1, 24)
            assert public["rating_count"] == int(status == "approved")
            assert public["total"] == int(status == "approved")
    finally:
        db.close()
        engine.dispose()
