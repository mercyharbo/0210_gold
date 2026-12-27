from datetime import timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError

from app.core.errors import AppError
from app.db.session import get_db_session
from app.main import create_app
from app.modules.catalog.models.catalog import GoldRate, StoreSettings
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.pricing.routes.estimate import DOCUMENTATION, EXAMPLE, EXAMPLES, MESSAGE
from app.modules.pricing.schemas.estimate import CostEstimateBody
from app.modules.pricing.services.estimate import estimate_costs
from gold_harness import NOW, fixture


def calculate(**values):
    return estimate_costs(CostEstimateBody(**{**EXAMPLE, **values}))


def test_target_and_profit_use_share_after_costs():
    result = calculate()
    assert result.proposed_total == 625000 and result.break_even == 561225
    assert result.estimated_payment_fee == 12500 and result.estimated_contribution == 62500
    result = calculate(mode="profit", selling_price=575000)
    assert result.estimated_contribution == 13500 and result.contribution_percent == Decimal("2.35")
    assert result.status == "below_target" and result.proposed_total == 625000
    assert calculate(mode="profit", selling_price=500000).status == "loss"
    assert calculate(payment_fee_fixed="200", payment_fee_cap="2000").proposed_total == 613334
    assert calculate(workmanship_included=False, workmanship="1000", local_transport="2", customs="3").order_costs == 551005


def test_discount_limits_and_fee_rounding():
    fixed = calculate(mode="discount", selling_price=650000, discount_amount=32500)
    assert fixed == calculate(mode="discount", selling_price=650000, discount_percent="5")
    assert fixed.max_target_discount == 25000 and fixed.max_break_even_discount == 88775
    assert fixed.evaluated_total == 617500 and fixed.estimated_payment_fee == 12350
    assert calculate(mode="discount", selling_price=11, discount_percent="50").evaluated_total == 6
    with pytest.raises(AppError):
        calculate(mode="discount", selling_price=1, discount_percent="1")
    result = estimate_costs(CostEstimateBody(supplier_cost="1", payment_fee_percent="0.49", target_contribution_percent="0"))
    assert result.break_even == result.proposed_total == 1 and result.status == "break_even"
    with pytest.raises(AppError):
        calculate(supplier_cost="99999999999999")


@pytest.mark.parametrize("invalid", [
    {"workmanship": 1}, {"payment_fee_percent": "90"}, {"payment_fee_cap": 0},
    {"mode": "profit"}, {"mode": "discount", "selling_price": 2, "discount_amount": 2},
    {"mode": "discount", "selling_price": 2, "discount_amount": 1, "discount_percent": "5"},
    {"discount_percent": "2"}, {"selling_price": 1}, {"packaging": "-1"}, {"retail_fixed": 1},
    {"weight_grams": "2", "karat": "18k", "supplier_rate": "20"},
])
def test_reject_bad_inputs(invalid):
    with pytest.raises(ValidationError):
        calculate(**invalid)


@pytest.mark.asyncio
async def test_private_read_only_estimates_and_revision_checks():
    engine, db, session, product = fixture()
    supplier = GoldRate(karat="18k", basis="supplier", rate=Decimal("120000"), observed_at=NOW - timedelta(days=2))
    db.add_all([supplier, StoreSettings(id=1, values={"local_shipping_fee": 500, "free_shipping_threshold": 300000})])
    db.commit()
    app = create_app()
    app.dependency_overrides[get_db_session] = lambda: session
    app.dependency_overrides[current_profile] = lambda: Profile(id="fixture", role="super_admin")
    app.dependency_overrides[admin_permissions] = lambda: frozenset({"gold_rates.update"})
    path = "/v1/admin/gold-pricing/estimate"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test",
                           headers={"Authorization": "Bearer fixture"}) as client:
        for example in EXAMPLES.values():
            response = await client.post(path, json=example["value"])
            assert response.status_code == 200 and response.json()["message"] == MESSAGE
            assert response.headers["cache-control"] == "no-store"
            if example["value"] == EXAMPLE:
                assert response.json() == DOCUMENTATION[200]["content"]["application/json"]["example"]
        excessive = await client.post(path, json={"supplier_cost": "99999999999999"})
        assert excessive.json() == DOCUMENTATION[422]["content"]["application/json"]["example"]
        data = response.json()["data"]
        assert Decimal(data["supplier_cost"]) == 255000 and data["current"]["total"] == 297500
        assert Decimal(data["current"]["contribution"]) == 42500
        assert Decimal(data["suggested_rate"]) * Decimal("2.125") >= data["proposed_total"]
        body = {"karat": "18k", "supplier_revision": supplier.revision, "weight_grams": "2.125", "customer_delivery": 100}
        result = (await client.post(path, json=body)).json()["data"]
        assert len(result["warnings"]) == 2 and result["supplier_rate"] == "120000.00"
        assert not db.new and not db.dirty and product.status == "active"
        larger = await client.post(path, json={**body, "weight_grams": "4"})
        assert len(larger.json()["data"]["warnings"]) == 1
        conflict = await client.post(path, json={**body, "supplier_revision": str(uuid4())})
        assert conflict.status_code == 409
        assert conflict.json()["error"]["message"] == DOCUMENTATION[409]["content"]["application/json"]["example"]["error"]["message"]
        assert (await client.post(path, json={**body, "karat": "9k"})).status_code == 422
        supplier.expires_at = NOW - timedelta(minutes=1)
        db.get(GoldRate, ("18k", "selling")).expires_at = supplier.expires_at
        db.commit()
        assert (await client.post(path, json=body)).status_code == 409
        manual = await client.post(path, json=EXAMPLES["weighted"]["value"])
        assert manual.json()["data"]["current"] is None
    db.close()
    engine.dispose()
