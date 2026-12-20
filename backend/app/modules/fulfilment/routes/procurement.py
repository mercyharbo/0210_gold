from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Body, Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db_session
from app.modules.fulfilment.docs.procurement import ACCESS, EXAMPLES, WRITE, responses
from app.modules.fulfilment.schemas.procurement import Action, ProcurementData
from app.modules.fulfilment.services.procurement import advance, load, report
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import require_permission
from app.schemas.envelope import ApiSuccess

router = APIRouter(prefix="/admin/procurement", tags=["supplier procurement"])
Session = Annotated[AsyncSession, Depends(get_db_session)]
Manager = Annotated[Profile, Depends(require_permission("orders.manage_procurement"))]
Key = Annotated[str, Header(alias="Idempotency-Key", min_length=8, max_length=128,
                            pattern=r"^[A-Za-z0-9_.:-]+$", description="Unique per order and update. Reuse on retries.")]


@router.get("/{identifier}", operation_id="getOrderProcurement", response_model=ApiSuccess[ProcurementData],
            summary="Read private supplier progress", description=ACCESS + "No body. No changes.",
            responses=responses("Supplier progress loaded."))
async def read(identifier: UUID, session: Session, admin: Manager):
    data = report(*await load(session, str(identifier), lock=True))
    return ApiSuccess(status=200, message="Supplier progress loaded.", data=data)


@router.post("/{identifier}", operation_id="recordOrderProcurement", response_model=ApiSuccess[ProcurementData],
             summary="Record a supplier milestone or inspection", description=ACCESS + WRITE,
             responses=responses("Supplier progress recorded."))
async def update(identifier: UUID, session: Session, admin: Manager, key: Key,
                 body: Annotated[Action, Body(discriminator="action", openapi_examples=EXAMPLES)]):
    data = await advance(session, str(identifier), body, key, admin.id)
    message = "Inspection recorded. Dispatch is on hold." if data.status == "on_hold" else "Supplier progress recorded."
    return ApiSuccess(status=200, message=message, data=data)
