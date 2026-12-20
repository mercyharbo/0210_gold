from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StrictBool

from app.modules.checkout.schemas.checkout import StrictBody
from app.modules.pricing.schemas.gold import Karat

Stage = Literal["pending", "ordered", "supplier_paid", "in_transit", "received", "on_hold", "inspected", "packaged"]
Reference = Annotated[str, Field(min_length=1, max_length=160)]
Grams = Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=3, description="Grams per piece, up to three decimal places.")]


class Ordered(StrictBody):
    action: Literal["ordered"]
    supplier_reference: Reference


class Paid(StrictBody):
    action: Literal["supplier_paid"]
    payment_reference: Reference
    amount: Decimal = Field(gt=0, max_digits=18, decimal_places=2, description="Actual private supplier payment in stated currency.")
    currency: str = Field(pattern="^[A-Z]{3}$", description="Three-letter currency code, e.g. AED.")


class Transit(StrictBody):
    action: Literal["in_transit"]
    shipment_reference: Reference


class Received(StrictBody):
    action: Literal["received"]
    receipt_reference: Reference


class Piece(StrictBody):
    design_matches: StrictBool = Field(description="Staff check of design, condition and selected options.")
    weight_grams: Grams | None = None
    karat: Karat | None = None


class InspectionLine(StrictBody):
    position: int = Field(strict=True, ge=0, le=99, description="Zero-based original order line position.")
    pieces: list[Piece] = Field(max_length=10000, description="One observation per received piece. Empty records a missing line.")


class Inspection(StrictBody):
    action: Literal["inspect"]
    note: str = Field(min_length=1, max_length=500, description="Inspection method, discrepancies or corrective work.")
    lines: list[InspectionLine] = Field(min_length=1, max_length=100)


class Packaged(StrictBody):
    action: Literal["packaged"]
    package_reference: Reference


Action = Annotated[Ordered | Paid | Transit | Received | Inspection | Packaged, Field(discriminator="action")]


class SupplierLine(StrictBody):
    variant_id: UUID | None = None
    variant_sku: str | None = None
    size: str | None = None
    color: str | None = None
    position: int
    name: str
    quantity: int
    karat: Karat | None = None
    weight_grams: Grams | None = None


class History(StrictBody):
    sequence: int
    actor_id: str
    created_at: datetime
    status: Stage
    details: Action


class ProcurementData(StrictBody):
    order_id: UUID
    status: Stage
    lines: list[SupplierLine]
    history: list[History]
