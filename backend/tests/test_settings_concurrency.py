import asyncio
import os
from decimal import Decimal
from unittest.mock import AsyncMock

import pytest
from sqlalchemy import delete

from app.core.errors import AppError
from app.modules.catalog.docs.store_settings import DELIVERY, GENERAL
from app.modules.catalog.models.catalog import StoreSettings
from app.modules.catalog.schemas.settings_edit import DeliveryEdit
from app.modules.catalog.services import store_settings
from app.modules.checkout.schemas.checkout import OrderBody, QuoteBody
from app.modules.checkout.services import quotes
from app.modules.checkout.services.checkout_owner import CheckoutOwner
from app.modules.identity.models.profile import Profile
from app.modules.orders.services import orders
from gold_harness import FIRST, PRODUCT, fixture


@pytest.mark.skipif(os.getenv("RUN_COMMERCE_DB_TESTS") != "local", reason="Disposable local PostgreSQL only")
def test_simultaneous_section_writes(commerce):
    commerce.activate(commerce.admin)

    async def race():
        async with commerce.factory() as session:
            await session.execute(delete(StoreSettings).where(StoreSettings.id == 1))
            await session.commit()

        async def patch(body):
            return await commerce.request("PATCH", "admin/settings", body)

        # The empty-table case must also serialize the initial insert.
        general, delivery = await asyncio.gather(patch(GENERAL), patch(DELIVERY))
        assert general.status_code == delivery.status_code == 200
        saved = (await commerce.request("GET", "admin/settings")).json()["data"]
        assert saved["support_email"] == GENERAL["support_email"]
        assert saved["local_shipping_fee"] == DELIVERY["local_shipping_fee"]

        revision = saved["general_edit"]["revision"]
        results = await asyncio.gather(*(patch(dict(GENERAL, expected_revision=revision, store_name=name))
                                         for name in ("First example", "Second example")))
        assert sorted(result.status_code for result in results) == [200, 409]
        winner = next(result for result in results if result.status_code == 200)
        current = (await commerce.request("GET", "admin/settings")).json()["data"]
        assert current == winner.json()["data"]
        assert current["delivery_edit"] == saved["delivery_edit"]

    commerce.run(race())


@pytest.mark.asyncio
async def test_delivery_change_invalidates_quotes_and_preserves_created_orders(monkeypatch):
    engine, db, session, _ = fixture()
    monkeypatch.setattr(orders, "advisory", AsyncMock())
    monkeypatch.setattr(store_settings, "advisory", AsyncMock())
    actor = Profile(id="alice", role="admin", name="Example operator")
    owner = CheckoutOwner("account", None, "fixture@example.test")
    body = QuoteBody(items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "quantity": 1}], shipping={
        "name": "Fixture Recipient", "phone": "08012345678", "address": "12 Example Road",
        "country": "Nigeria", "state": "Lagos", "local_area": "Ikeja"})
    first = await quotes.create_quote(session, owner, body)
    flat = DeliveryEdit(**dict(DELIVERY, delivery_mode="flat", free_shipping_threshold="0"))
    settings = await store_settings.save_settings(session, actor, flat)
    with pytest.raises(AppError) as error:
        await orders.create_order(session, owner, OrderBody(quote_id=first.id), "first-quote")
    assert error.value.code == "QUOTE_CHANGED"

    updated = await quotes.create_quote(session, owner, body)
    created = await orders.create_order(session, owner, OrderBody(quote_id=updated.id), "second-quote")
    assert created.total == Decimal("282500.00")
    included = DeliveryEdit(**dict(DELIVERY, delivery_mode="included", local_shipping_fee="0",
                                   free_shipping_threshold="0", expected_revision=settings.delivery_edit.revision))
    await store_settings.save_settings(session, actor, included)
    repeated = await orders.create_order(session, owner, OrderBody(quote_id=updated.id), "second-quote")
    assert repeated.id == created.id and repeated.total == Decimal("282500.00")
    db.close()
    engine.dispose()
