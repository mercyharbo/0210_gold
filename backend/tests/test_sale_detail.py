from unittest.mock import AsyncMock

import httpx
import pytest

from app.db.session import get_db_session
from app.main import create_app
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.inventory.schemas.ledger import Collection, SaleBatch
from app.modules.inventory.services import ledger
from gold_harness import FIRST, PRODUCT, SECOND, fixture


@pytest.fixture
async def shop(monkeypatch):
    engine, db, session, product = fixture()
    monkeypatch.setattr(ledger, "advisory", AsyncMock())
    staff = Profile(id="cashier", role="admin", email="staff@example.test", name="Example staff")
    db.add(staff)
    db.commit()
    sale = await ledger.write(session, SaleBatch(
        channel="whatsapp", amount="50.01", receipt="initial", reference="WA-100",
        customer={"phone": "+2348000000000"}, items=[
            dict(item=dict(product_id=PRODUCT, quantity=1, gold_option_id=option),
                 availability_mode="owned_stock", unit_price="100.00") for option in (FIRST, SECOND)
        ],
    ), "external-1", staff.id)
    app = create_app()
    roles = {"inventory.view", "inventory.record_sales"}
    app.dependency_overrides[get_db_session] = lambda: session
    app.dependency_overrides[current_profile] = lambda: staff
    app.dependency_overrides[admin_permissions] = lambda: frozenset(roles)
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            yield client, f"/v1/admin/inventory/sales/{sale.id}", roles, product, session
    finally:
        db.close()
        engine.dispose()


async def test_detail_receipt_once_and_permissions(shop):
    client, path, roles, _, _ = shop
    result = await client.get(path)
    assert result.status_code == 200 and "no-store" in result.headers["cache-control"]
    assert result.json()["message"] == "External sale loaded."
    data = result.json()["data"]
    assert len(data["sale"]["lines"]) == 2 and data["sale"]["customer"]["phone"]
    assert data["payments"]["total"] == 1 and data["closure"] is None
    payment, = data["payments"]["items"]
    assert payment["actor_name"] == "Example staff" and payment["actor_id"] == "cashier"
    assert payment["amount"] == "50.01" and payment["receipt"] == "INITIAL"
    assert "staff@example" not in result.text and "external-1" not in result.text
    assert (await client.get(path + "?page=0")).status_code == 422
    assert (await client.get(path.replace(path[-36:], PRODUCT))).status_code == 404
    roles.remove("inventory.record_sales")
    assert (await client.get(path)).json()["data"]["sale"]["customer"] is None
    assert (await client.post(path + "/collections", json={"amount": "10", "receipt": "test"},
                              headers={"Idempotency-Key": "read-only"})).status_code == 403
    roles.clear()
    assert (await client.get(path)).status_code == 403


async def test_partial_payment_replay_stale_close_and_final_return(shop):
    client, path, _, product, _ = shop

    async def post(key, body, action="collections"):
        return await client.post(path + "/" + action, headers={"Idempotency-Key": key}, json=body)

    partial = dict(amount="100.00", receipt="second", expected_collected="50.01")
    for _ in range(2):
        result = await post("second-pay", partial)
        assert result.json()["data"]["balance_due"] == "49.99"
    assert (await post("third-pay", dict(partial, amount="1", receipt="other"))).json()["error"]["code"] == "SALE_CHANGED"
    close = dict(action="cancelled", reason="Pieces recovered", restock=True, expected_collected="50.01")
    stale = await post("stale-close", close, "close")
    assert stale.status_code == 409 and stale.json()["error"]["code"] == "SALE_CHANGED"
    paid = await post("payment-3", dict(amount="49.99", receipt="third", expected_collected="150.01"))
    assert paid.json()["data"]["status"] == "completed" and product.stock == 2
    for _ in range(2):
        result = await post("return-01", dict(close, action="returned", expected_collected="200.00"), "close")
        assert result.json()["data"]["status"] == "returned"
    assert product.stock == 4
    for page in [1, 2, 3, 4]:
        detail = (await client.get(path, params={"page_size": 1, "page": page})).json()["data"]
        assert detail["payments"]["total"] == 3
        assert len(detail["payments"]["items"]) == int(page <= 3)
        assert detail["closure"]["action"] == "returned" and detail["closure"]["restored_quantity"] == 2
        assert detail["closure"]["reason"] == "Pieces recovered"
        assert detail["closure"]["actor_name"] == "Example staff"


async def test_legacy_payment_retry_and_cancel_without_restock(shop):
    client, path, _, product, session = shop
    body = dict(receipt="old-receipt", amount="20")
    await ledger.write(session, Collection(**body), "legacy-key", "cashier", path[-36:])
    retry = await client.post(path + "/collections", headers={"Idempotency-Key": "legacy-key"}, json=body)
    assert retry.json()["data"]["collected"] == "70.01"
    result = await client.post(path + "/close", headers={"Idempotency-Key": "cancel-01"}, json={
        "reason": "Awaiting inspection", "action": "cancelled", "restock": False, "expected_collected": "70.01",
    })
    assert result.json()["data"]["balance_due"] == "0.00" and product.stock == 2
    detail = (await client.get(path)).json()["data"]
    assert detail["closure"]["restored_quantity"] == 0 and detail["payments"]["total"] == 2
