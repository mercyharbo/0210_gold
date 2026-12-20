from typing import Annotated
from uuid import UUID
from fastapi import APIRouter, Body, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db_session
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import require_permission
from app.modules.orders.schemas.acceptance import AcceptanceBody
from app.modules.orders.schemas.orders import AdminOrderData
from app.modules.orders.services.acceptance import decide
from app.modules.orders.docs.acceptance import BODY, DESCRIPTION, RESPONSES
from app.schemas.envelope import ApiSuccess

router = APIRouter(prefix="/admin/orders", tags=["admin orders and payments"])


@router.post("/{identifier}/acceptance", response_model=ApiSuccess[AdminOrderData],
             operation_id="decideOrderAcceptance", summary="Accept or decline a paid order",
             description=DESCRIPTION, responses=RESPONSES)
async def acceptance(identifier: UUID, body: Annotated[AcceptanceBody, Body(examples=[BODY])],
                     session: Annotated[AsyncSession, Depends(get_db_session)],
                     admin: Annotated[Profile, Depends(require_permission("orders.manage_delivery"))]):
    data = await decide(session, str(identifier), body, admin.id)
    return ApiSuccess(status=200, message="Order acceptance decision recorded.", data=data)
