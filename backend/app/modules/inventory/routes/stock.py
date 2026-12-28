from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db_session
from app.modules.identity.services.identity import require_permission
from app.modules.inventory.docs import stock as docs
from app.modules.inventory.schemas.stock import InventoryFilters, InventoryPage
from app.modules.inventory.services.stock import inventory_stock
from app.schemas.envelope import ApiSuccess

router = APIRouter(prefix="/admin/inventory", tags=["inventory"])


@router.get(
    "/stock", operation_id="listInventoryStock", summary="View owned stock, reservations and supplier availability",
    dependencies=[Depends(require_permission("inventory.view"))], response_model=ApiSuccess[InventoryPage],
    description=docs.DESCRIPTION, responses=docs.RESPONSES,
)
async def stock(
    filters: Annotated[InventoryFilters, Query()], response: Response, session: AsyncSession = Depends(get_db_session),
):
    response.headers["Cache-Control"] = "private, no-store"
    data = await inventory_stock(session, filters)
    return ApiSuccess(status=200, message=docs.LOADED, data=data)
