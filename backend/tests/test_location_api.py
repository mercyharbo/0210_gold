import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.db.session import get_db_session
from app.main import create_app
from app.modules.customers.schemas.account import AddressCreate
from app.modules.locations.services.locations import nigeria_locations

ADDRESS = {"recipient_name": "Ada James", "phone": "08012345678", "address_line_1": "12 Example Road"}


@pytest.fixture
def client():
    app = create_app()

    async def forbidden_database():
        raise AssertionError("Public location endpoints must not connect to the database")
        yield

    app.dependency_overrides[get_db_session] = forbidden_database
    with TestClient(app) as test_client:
        yield test_client


def test_states_are_public_sorted_and_use_address_values(client):
    response = client.get("/v1/locations/states")
    assert response.status_code == 200
    result = response.json()
    assert result["message"] == "States retrieved successfully."
    assert result["success"] is True and result["status"] == 200
    values = [item["value"] for item in result["data"]]
    assert values == sorted(nigeria_locations(), key=str.casefold)
    assert all(item["label"] == item["value"] for item in result["data"])


def test_lgas_are_public_sorted_and_all_options_pass_address_validation(client):
    for state, areas in nigeria_locations().items():
        response = client.get("/v1/locations/local-areas", params={"state": state})
        assert response.status_code == 200
        result = response.json()
        assert result["message"] == "Local government areas retrieved successfully."
        assert [item["value"] for item in result["data"]] == sorted(areas, key=str.casefold)
        for item in result["data"]:
            assert item["label"] == item["value"]
            assert AddressCreate(**ADDRESS, state=state, local_area=item["value"]).country == "Nigeria"


@pytest.mark.parametrize("params", [{}, {"state": ""}, {"state": "Not a state"}, {"state": "lagos"}, {"state": "x" * 101}])
def test_missing_or_invalid_state_uses_documented_field_errors(client, params):
    response = client.get("/v1/locations/local-areas", params=params)
    assert response.status_code == 422
    result = response.json()
    assert result["error"]["code"] == "VALIDATION_ERROR"
    assert result["error"]["message"] == "The request contains invalid fields."
    assert "query.state" in result["error"]["fieldErrors"]


@pytest.mark.parametrize("changes,field", [
    ({"state": "Unknown"}, "state"), ({"local_area": "Not an LGA"}, "local_area"),
    ({"state": "Ogun", "local_area": "Ikeja"}, "local_area"),
    ({"country": "Other"}, "country"), ({"postal_code": "x" * 21}, "postal_code"),
])
def test_address_validation_reports_the_actual_invalid_field(changes, field):
    with pytest.raises(ValidationError) as error:
        AddressCreate.model_validate({**ADDRESS, "state": "Lagos", "local_area": "Ikeja", **changes})
    assert any(item["loc"] == (field,) for item in error.value.errors())


def test_location_openapi_has_public_contracts_and_safe_examples(client):
    schema = client.app.openapi()
    for path in ("/v1/locations/states", "/v1/locations/local-areas"):
        operation = schema["paths"][path]["get"]
        assert not operation.get("security")
        assert operation["operationId"]
        assert "500" in operation["responses"]
        example = operation["responses"]["200"]["content"]["application/json"]["example"]
        assert example["message"] and example["success"]
    operation = schema["paths"]["/v1/locations/local-areas"]["get"]
    parameter = next(item for item in operation["parameters"] if item["name"] == "state")
    assert parameter["required"] and parameter["in"] == "query"
    assert "fieldErrors" in operation["responses"]["422"]["content"]["application/json"]["example"]["error"]
