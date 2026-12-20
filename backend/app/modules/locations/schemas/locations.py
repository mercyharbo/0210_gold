from pydantic import BaseModel, Field, field_validator

from app.modules.locations.services.locations import validate_nigerian_state


class LocationOption(BaseModel):
    label: str = Field(description="Human-readable state/FCT or local government area name.", examples=["Lagos"])
    value: str = Field(description="Exact value accepted by the address API; do not rename or change case.", examples=["Lagos"])


class LocalAreaQuery(BaseModel):
    state: str = Field(min_length=1, max_length=100,
        description="Required exact state/FCT value from GET /v1/locations/states. Nigeria only.", examples=["Lagos"])

    @field_validator("state")
    @classmethod
    def known_state(cls, value: str) -> str:
        return validate_nigerian_state(value)
