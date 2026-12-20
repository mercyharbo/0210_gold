from datetime import datetime
from typing import Literal
from pydantic import Field
from app.modules.checkout.schemas.checkout import StrictBody


AcceptanceStatus = Literal["not_required", "pending", "accepted", "declined"]


class AcceptanceBody(StrictBody):
    decision: Literal["accepted", "declined"] = Field(description="Final whole-order merchant decision, only after verified full payment. No partial acceptance.")
    note: str = Field(min_length=1, max_length=1000, description="Required private supplier confirmation or decline reason. Never returned to customers.")


class AcceptanceData(AcceptanceBody):
    id: str
    actor_id: str
    created_at: datetime
