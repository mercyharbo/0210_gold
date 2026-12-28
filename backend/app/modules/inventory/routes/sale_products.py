from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db_session
from app.modules.identity.services.identity import require_permission
from app.modules.inventory.docs import sale_products as docs
from app.modules.inventory.schemas.sale_products import SaleProductFilters, SaleProductPage
from app.modules.inventory.services.sale_products import sale_products
from app.schemas.envelope import ApiSuccess

router = APIRouter(prefix="/admin/inventory", tags=["inventory"])


@router.get(
    "/sale-products", operation_id="listSaleProducts", summary="Find published selections for an external sale",
    dependencies=[Depends(require_permission("inventory.record_sales"))], response_model=ApiSuccess[SaleProductPage],
    description=docs.DESCRIPTION, responses=docs.RESPONSES,
)
async def lookup(
    filters: Annotated[SaleProductFilters, Query()], response: Response, session: AsyncSession = Depends(get_db_session),
):
    response.headers["Cache-Control"] = "private, no-store"
    data = await sale_products(session, filters)
    return ApiSuccess(status=200, message=docs.LOADED, data=data)
