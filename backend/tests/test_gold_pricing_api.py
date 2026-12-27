from decimal import Decimal
from unittest.mock import AsyncMock

import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError

from app.db.session import get_db_session
from app.main import create_app
from app.modules.catalog.schemas.catalog_settings import RateData
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.pricing.docs.gold import RATE_BODY, RATE_DATA
from app.modules.pricing.routes import gold
from app.modules.pricing.schemas.estimate import CostEstimateBody, CostEstimateData
from app.modules.pricing.schemas.gold import ManualRateBody, PurityData, RateHistoryPage
from app.modules.pricing.services.estimate import estimate_costs
from app.schemas.envelope import ApiFailure


@pytest.mark.asyncio
async def test_gold_routes_require_permissions_and_cookie_csrf(monkeypatch):
    app = create_app()
    granted = set()

    async def database():
        yield None

    async def profile():
        return Profile(id="fixture", role="admin")

    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = profile
    app.dependency_overrides[admin_permissions] = lambda: frozenset(granted)
    monkeypatch.setattr(gold, "set_manual_rate", AsyncMock(return_value=RateData.model_validate(RATE_DATA)))
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        path = "/v1/admin/gold-rates/18k"
        assert (await client.put(path, json=RATE_BODY)).status_code == 403
        granted.add("gold_rates.view")
        assert (await client.put(path, json=RATE_BODY)).status_code == 403
        granted.add("gold_rates.update")
        response = await client.put(path, json=RATE_BODY, headers={"Authorization": "Bearer fixture"})
        assert response.status_code == 200 and response.json()["message"] == "Gold rate saved."
        assert gold.set_manual_rate.await_args.args[-1] == "fixture"
        untyped = {k: v for k, v in RATE_BODY.items() if k != "basis"}
        assert (await client.put(path, json=untyped)).status_code == 422
        retired = await client.put("/v1/admin/gold-rates", json={"rates": {}}, headers={"Authorization": "Bearer fixture"})
        assert retired.status_code == 409 and retired.json()["error"]["code"] == "BULK_RATES_DISABLED"
        assert (await client.put("/v1/admin/gold-rates/25k", json=RATE_BODY)).status_code == 422
        response = await client.post("/v1/admin/gold-pricing/estimate", json={"supplier_cost": "500000"})
        assert response.status_code == 200 and response.json()["data"]["proposed_total"] == 500000
        app.dependency_overrides.pop(current_profile)
        client.cookies.set("fmluxe_session", "fixture")
        assert (await client.put(path, json=RATE_BODY)).status_code == 403
        assert gold.set_manual_rate.await_count == 1


def test_cost_estimate_covers_supplied_costs_fees_and_target_without_changing_prices():
    body = CostEstimateBody(supplier_cost="500000", procurement_transport="20000", packaging="5000",
        customer_delivery="10000", contingency="15000", payment_fee_percent="2", target_contribution_percent="15")
    result = estimate_costs(body)
    assert result.order_costs == Decimal(550000)
    assert result.proposed_total == 662651
    assert result.estimated_contribution >= Decimal(result.proposed_total) * Decimal("0.15")
    assert result.estimated_contribution + result.estimated_payment_fee + result.order_costs == result.proposed_total
    for changes in ({"supplier_cost": -1}, {"payment_fee_percent": 50, "target_contribution_percent": 50}):
        with pytest.raises(ValidationError):
            CostEstimateBody.model_validate({"supplier_cost": 1, **changes})


def test_new_gold_openapi_examples_validate_and_have_required_permissions():
    schema = create_app().openapi()
    models = {
        "listPublicGoldPurities": list[PurityData], "listAdminGoldPurities": list[PurityData],
        "getGoldRates": list[RateData], "configureGoldPurity": PurityData, "setVersionedGoldRate": RateData,
        "listGoldRateHistory": RateHistoryPage, "estimateGoldOrderCosts": CostEstimateData,
    }
    from pydantic import TypeAdapter
    for path, methods in schema["paths"].items():
        for method, operation in methods.items():
            model = models.get(operation["operationId"])
            if model is None:
                continue
            if path.startswith("/v1/admin/"):
                assert operation["x-required-permissions"]
                assert operation["security"] == [{"HTTPBearer": []}, {"BackendSession": []}]
            example = operation["responses"]["200"]["content"]["application/json"]["example"]
            TypeAdapter(model).validate_python(example["data"])
            if operation["operationId"] == "setVersionedGoldRate":
                for value in operation["requestBody"]["content"]["application/json"]["examples"].values():
                    ManualRateBody.model_validate(value["value"])
            for code in (401, 403, 409, 422, 503):
                if str(code) in operation["responses"]:
                    ApiFailure.model_validate(operation["responses"][str(code)]["content"]["application/json"]["example"])
