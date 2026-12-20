from app.core.permissions import ALL_PERMISSIONS
from app.modules.identity.services.identity import admin_permissions
from copy import deepcopy
import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from fastapi.routing import APIRoute

from app.modules.checkout.docs.commerce_examples import ORDER
from app.modules.orders.routes import admin_orders
from app.modules.customers.routes import account_operations
from app.core.errors import AppError
from app.db.session import get_db_session
from app.main import create_app
from app.modules.fulfilment.schemas.operations import TransitionBody
from app.modules.fulfilment.services import fulfilment
from app.modules.payments.services import reconciliation
from app.modules.identity.services.identity import current_profile


@pytest.fixture
def api(monkeypatch):
    app = create_app()
    profile = SimpleNamespace(id="admin_fixture", role="admin")

    async def database():
        yield SimpleNamespace()

    async def identity():
        return profile

    data = {**deepcopy(ORDER), "customer_id": None, "customer_email": "fixture@example.test", "audit": []}
    reader, transition, reconcile = (AsyncMock(return_value=data), AsyncMock(return_value=[data]), AsyncMock(return_value=data))
    monkeypatch.setattr(admin_orders, "read_order", reader)
    monkeypatch.setattr(account_operations, "transition", transition)
    monkeypatch.setattr(admin_orders, "reconcile", reconcile)
    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = identity
    app.dependency_overrides[admin_permissions] = lambda: ALL_PERMISSIONS  # holds every permission
    with TestClient(app) as client:
        yield client, profile, reader, transition, reconcile


def test_detail_actions_messages_admin_permissions_validation_and_examples(api):
    client, profile, reader, transition, reconcile = api
    paths = [("get", f"/v1/admin/orders/{ORDER['id']}", None, "Order details loaded."),
             ("post", f"/v1/admin/orders/{ORDER['id']}/fulfilment-transitions", {"status": "processing"}, "Order delivery status updated."),
             ("post", f"/v1/admin/payment-attempts/{ORDER['id']}/reconcile", None, "Payment status checked.")]
    for method, path, body, message in paths:
        response = client.request(method, path, json=body)
        assert response.status_code == 200 and response.json()["message"] == message
        profile.role = "customer"
        assert client.request(method, path, json=body).status_code == 403
        profile.role = "admin"
    reader.assert_awaited_once()
    transition.assert_awaited_once()
    reconcile.assert_awaited_once()
    endpoint = paths[1][1]
    for body in [{"status": "delivered", "carrier": "invalid"}, {"status": "shipped"},
                 {"status": "shipped", "carrier": "x" * 101, "tracking_reference": "T"},
                 {"status": "shipped", "carrier": "C", "tracking_reference": "x" * 201}]:
        assert client.post(endpoint, json=body).status_code == 422
    schema = client.app.openapi()
    for route in client.app.routes:
        if not isinstance(route, APIRoute) or route.operation_id not in {"getAdminOrder", "transitionOrderFulfilment", "reconcileBachsPayment"}:
            continue
        operation = schema["paths"][route.path][next(iter(route.methods)).lower()]
        assert operation["security"]
        example = operation["responses"]["200"]["content"]["application/json"]["example"]
        assert example["message"]
        route.response_model.model_validate(example)


def test_action_endpoints_keep_cookie_csrf_and_unauthenticated_boundaries(api):
    client, _, _, transition, reconcile = api
    client.app.dependency_overrides.pop(current_profile)
    for path in [f"/v1/admin/orders/{ORDER['id']}/fulfilment-transitions",
                 f"/v1/admin/payment-attempts/{ORDER['id']}/reconcile"]:
        assert client.post(path, json={"status": "processing"}).status_code == 401
        client.cookies.set("fmluxe_session", "opaque-fixture")
        response = client.post(path, json={"status": "processing"})
        assert response.status_code == 403 and response.json()["error"]["code"] == "CSRF_REJECTED"
        client.cookies.clear()
    transition.assert_not_awaited()
    reconcile.assert_not_awaited()


@pytest.mark.asyncio
async def test_fulfilment_requires_paid_forward_steps_and_identical_retries(monkeypatch):
    row = SimpleNamespace(id=ORDER["id"], status="paid", acceptance_status="accepted", procurement_status=None, fulfilment_status="unfulfilled", customer_id=None,
                          carrier=None, tracking_reference=None)
    records = []
    session = SimpleNamespace(scalars=AsyncMock(return_value=SimpleNamespace(all=lambda: [row])),
                              add=records.append, commit=AsyncMock())
    monkeypatch.setattr(fulfilment, "order_data", AsyncMock(return_value={"id": row.id}))
    await fulfilment.transition(session, [row.id], TransitionBody(status="processing"), "admin")
    assert row.fulfilment_status == "processing" and len(records) == 1
    assert session.scalars.await_args.args[0]._for_update_arg is not None
    await fulfilment.transition(session, [row.id], TransitionBody(status="processing"), "admin")
    assert len(records) == 1
    with pytest.raises(AppError, match="one step"):
        await fulfilment.transition(session, [row.id], TransitionBody(status="delivered"), "admin")
    shipped = TransitionBody(status="shipped", carrier="Courier", tracking_reference="T-1")
    await fulfilment.transition(session, [row.id], shipped, "admin")
    await fulfilment.transition(session, [row.id], shipped, "admin")
    assert len(records) == 2 and row.tracking_reference == "T-1"
    with pytest.raises(AppError, match="different tracking"):
        await fulfilment.transition(session, [row.id], shipped.model_copy(update={"tracking_reference": "T-2"}), "admin")
    await fulfilment.transition(session, [row.id], TransitionBody(status="delivered"), "admin")
    assert len(records) == 3
    for status in ["awaiting_payment", "cancelled", "expired", "payment_review"]:
        row.status = status
        with pytest.raises(AppError, match="confirmed paid"):
            await fulfilment.transition(session, [row.id], TransitionBody(status="delivered"), "admin")
    assert len(records) == 3


@pytest.mark.asyncio
async def test_reconciliation_requires_session_and_uses_verified_effects_not_caller_status(monkeypatch):
    attempt = SimpleNamespace(id="attempt", checkout_id=None, order_id=ORDER["id"])
    session = SimpleNamespace(get=AsyncMock(return_value=attempt), commit=AsyncMock(), add=lambda _: None)
    provider = AsyncMock(return_value={"checkout_id": "session", "reference": "attempt", "charge": {
        "status": "succeeded", "id": "charge", "amount": "100.00", "currency": "NGN"}})
    effects = AsyncMock()
    monkeypatch.setattr(reconciliation.bachs_provider, "retrieve_session", provider)
    monkeypatch.setattr(reconciliation, "apply_event", effects)
    monkeypatch.setattr(reconciliation, "read_order", AsyncMock(return_value={"id": attempt.order_id}))
    with pytest.raises(AppError, match="don’t pay again"):
        await reconciliation.reconcile(session, attempt.id, "admin")
    provider.assert_not_awaited()
    attempt.checkout_id = "session"
    await reconciliation.reconcile(session, attempt.id, "admin")
    assert effects.await_args.args[2] == "collection.succeeded"
    assert effects.await_args.args[3]["amount"] == "100.00"
    assert effects.await_args.kwargs == {"actor_id": "admin", "reconciliation": True}
    provider.return_value["reference"] = "other"
    with pytest.raises(AppError, match="unexpected payment"):
        await reconciliation.reconcile(session, attempt.id, "admin")


@pytest.mark.asyncio
async def test_concurrent_identical_delivery_actions_share_one_record_under_mock_lock(monkeypatch):
    # Models transaction locking, not real PostgreSQL isolation or load behavior.
    lock = asyncio.Lock()
    records = []
    row = SimpleNamespace(id=ORDER["id"], status="paid", acceptance_status="accepted", procurement_status=None, fulfilment_status="unfulfilled",
                          customer_id=None, carrier=None, tracking_reference=None)

    class Session:
        async def scalars(self, query):
            assert query._for_update_arg is not None
            await lock.acquire()
            return SimpleNamespace(all=lambda: [row])

        def add(self, value):
            records.append(value)

        async def commit(self):
            lock.release()

    monkeypatch.setattr(fulfilment, "order_data", AsyncMock(return_value={"id": row.id}))
    body = TransitionBody(status="processing")
    await asyncio.gather(*(fulfilment.transition(Session(), [row.id], body, "admin") for _ in range(2)))
    assert len(records) == 1 and row.fulfilment_status == "processing"
