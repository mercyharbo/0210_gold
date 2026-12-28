from typing import Literal
from uuid import UUID

from pydantic import Field, model_validator

from app.modules.checkout.schemas.checkout import StrictBody

ReasonCode = Literal["received", "purchased", "count_error", "recovered", "damaged", "missing", "stolen", "other"]
REASONS = {
    "received": "New stock received", "purchased": "Additional stock purchased",
    "count_error": "Counting error", "recovered": "Missing stock recovered",
    "damaged": "Damaged", "missing": "Missing", "stolen": "Stolen", "other": "Other",
}
Count = dict(ge=0, le=2147483647, strict=True)


class Adjustment(StrictBody):
    product_id: UUID
    variant_id: UUID | None = Field(None, description="Required only for size or colour variant stock.")
    gold_option_id: UUID | None = Field(None, description="Required only for exact or shared gold option stock.")
    expected_stock: int = Field(**Count, description="Last seen physical product total, including held pieces.")
    expected_option_stock: int | None = Field(None, **Count, description="Physical option count, required only for options.")
    kind: Literal["receipt", "correction"]
    change: int = Field(strict=True, ge=-2147483647, le=2147483647, description="Signed whole pieces, positive for receipts.")
    reason_code: ReasonCode = Field(description="Receipt: received/purchased. Corrections: count_error, recovered (+), "
                                               "damaged/missing/stolen (-). Other requires a note for either kind.")
    reason: str = Field("", max_length=500, description="Optional staff note. Required for other. Never include personal data.")

    @model_validator(mode="after")
    def validate_adjustment(self):
        self.reason = self.reason.strip()
        if self.variant_id and self.gold_option_id:
            raise ValueError("Select only one stock option.")
        if bool(self.variant_id or self.gold_option_id) != (self.expected_option_stock is not None):
            raise ValueError("Include an option count only when adjusting an option.")
        if not self.change or (self.kind == "receipt" and self.change < 0):
            raise ValueError("Record a positive receipt or a nonzero correction.")
        allowed = {"received", "purchased"} if self.kind == "receipt" else (
            {"count_error", "recovered"} if self.change > 0 else {"count_error", "damaged", "missing", "stolen"})
        if self.reason_code == "other" and not self.reason:
            raise ValueError("Explain the adjustment in the notes.")
        if self.reason_code not in allowed | {"other"}:
            raise ValueError("Choose a reason that matches this stock change.")
        return self
