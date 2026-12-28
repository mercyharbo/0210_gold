from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Body, Depends, Header, Path, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db_session
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, require_permission
from app.modules.inventory.docs import ledger as docs
from app.modules.inventory.schemas.history import MovementFilters, MovementHistory
from app.modules.inventory.schemas.ledger import (
    Adjustment, BalancePayment, ChannelData, CloseBody, MovementData, SaleBatch, SaleBody, SaleData,
)
from app.modules.inventory.schemas.sale_detail import SaleDetail
from app.modules.inventory.services.sale_detail import sale_detail
from app.modules.inventory.schemas.sale_history import SaleFilters, SaleHistory
from app.modules.inventory.services.sale_history import sale_history
from app.modules.inventory.services.ledger import write
from app.modules.inventory.services.reads import channels
from app.modules.inventory.services.history import history
from app.schemas.envelope import ApiSuccess

router = APIRouter(prefix="/admin/inventory", tags=["inventory"])
Session = Annotated[AsyncSession, Depends(get_db_session)]
Viewer = Annotated[Profile, Depends(require_permission("inventory.view"))]
Seller = Annotated[Profile, Depends(require_permission("inventory.record_sales"))]
Adjuster = Annotated[Profile, Depends(require_permission("inventory.adjust"))]
Reporter = Annotated[Profile, Depends(require_permission("inventory.reports"))]
Key = Annotated[str, Header(alias="Idempotency-Key", min_length=8, max_length=128, pattern=r"^[A-Za-z0-9_.:-]+$")]
Number = Annotated[int, Query(ge=1, le=10000000)]
Size = Annotated[int, Query(ge=1, le=100)]
SALES = docs.ACCESS + docs.WRITE + "Requires inventory.record_sales. "


@router.get("/sales", operation_id="listExternalSales", response_model=ApiSuccess[SaleHistory],
            summary="Review external sales and current balances", description=docs.SALES_READ,
            responses=docs.responses("External sales loaded.", docs.SALES_PAGE))
async def sales(session: Session, admin: Viewer, response: Response,
                permissions: Annotated[frozenset[str], Depends(admin_permissions)],
                filters: Annotated[SaleFilters, Query()]):
    data = await sale_history(session, filters)
    response.headers["Cache-Control"] = "private, no-store"
    if "inventory.record_sales" not in permissions:
        for sale in data["items"]:
            sale.customer = None
    return ApiSuccess(status=200, message="External sales loaded.", data=data)


@router.post("/sales", operation_id="recordExternalSale", response_model=ApiSuccess[SaleData],
             summary="Record one external payment for one or more products",
             description=SALES + "Send items (1–100 distinct published selections) or the legacy single item shape. "
             "Each line needs current sourcing and agreed NGN per piece. Supply variant_id for variants, "
             "gold_option_id for gold options and weight_grams per piece only for ranges. "
             "Optional contact fields create no website account. Unique sale and receipt references ignore case. "
             "The agreed line totals share one deposit or full payment. Owned pieces are deducted once, respecting "
             "website holds. Supplier items leave counts unchanged. Any invalid line rejects the whole sale. "
             "Conflicts include changed stock, duplicate references and changed retries. Use lines for all selections.",
             responses=docs.responses("External sale recorded.", docs.BATCH_RESULT, write=True, field="header.Idempotency-Key"))
async def record(session: Session, admin: Seller, key: Key, response: Response,
                 body: Annotated[SaleBatch | SaleBody, Body(examples=[docs.BATCH, docs.CREATE])]):
    response.headers["Cache-Control"] = "private, no-store"
    data = await write(session, body, key, admin.id)
    return ApiSuccess(status=200, message="External sale recorded.", data=data)


@router.get("/sales/{identifier}", operation_id="getExternalSale", response_model=ApiSuccess[SaleDetail],
            summary="Review an external sale and its receipts", description=docs.DETAIL_READ,
            responses=docs.responses("External sale loaded.", docs.DETAIL, sale=True))
async def detail(identifier: Annotated[UUID, Path(description="External sale UUID from the sales list.")],
                 session: Session, admin: Viewer, response: Response,
                 permissions: Annotated[frozenset[str], Depends(admin_permissions)],
                 page: Annotated[int, Query(ge=1, le=10000000, description="One-based payment page.")] = 1,
                 page_size: Annotated[int, Query(ge=1, le=100, description="Receipts per page.")] = 20):
    response.headers["Cache-Control"] = "private, no-store"
    data = await sale_detail(session, str(identifier), page, page_size, "inventory.record_sales" in permissions)
    return ApiSuccess(status=200, message="External sale loaded.", data=data)


@router.post("/sales/{identifier}/collections", operation_id="collectExternalBalance", response_model=ApiSuccess[SaleData],
             description=SALES + docs.REVISION + "Sale UUID. Unique receipt. Open deposits only. Overpayment conflicts. "
             "One balance across all lines. Exact payoff completes sale. No further stock deduction.",
             responses=docs.responses("Balance payment recorded.", dict(docs.SALE, collected="150000.00",
                 balance_due="0.00", status="completed"), write=True, sale=True, field="amount"))
async def collect(identifier: UUID, session: Session, admin: Seller, key: Key, response: Response,
                  body: Annotated[BalancePayment, Body(examples=[docs.COLLECT])]):
    response.headers["Cache-Control"] = "private, no-store"
    data = await write(session, body, key, admin.id, str(identifier))
    return ApiSuccess(status=200, message="Balance payment recorded.", data=data)


@router.post("/sales/{identifier}/close", operation_id="closeExternalSale", response_model=ApiSuccess[SaleData],
             description=SALES + docs.REVISION + "Sale UUID. Cancel a deposit or return a completed sale in full once. "
             "Explicit restock restores all eligible owned lines atomically. Supplier lines are skipped in mixed "
             "sales and supplier-only restocking conflicts. Prior collections remain in gross totals.",
             responses=docs.responses("External sale closed.", dict(docs.SALE, status="cancelled", balance_due="0.00"),
                                      write=True, sale=True, field="reason"))
async def close(identifier: UUID, session: Session, admin: Seller, key: Key, response: Response,
                body: Annotated[CloseBody, Body(examples=[docs.CLOSE])]):
    response.headers["Cache-Control"] = "private, no-store"
    data = await write(session, body, key, admin.id, str(identifier))
    return ApiSuccess(status=200, message="External sale closed.", data=data)


@router.post("/adjustments", operation_id="adjustOwnedStock", response_model=ApiSuccess[MovementData],
             description=docs.ACCESS + docs.WRITE + "Requires inventory.adjust. Receive or correct owned pieces. "
             "Supply expected_stock (physical product total) and reason_code. A stale count returns 409 STOCK_CHANGED. "
             "For options include expected_option_stock and either variant_id or gold_option_id. Cannot remove held pieces or exceed capacity.",
             responses=docs.responses("Stock adjustment recorded.", docs.ENTRY, write=True, field="change"))
async def adjust(session: Session, admin: Adjuster, key: Key, body: Annotated[Adjustment, Body(examples=[docs.ADJUST])]):
    data = await write(session, body, key, admin.id)
    return ApiSuccess(status=200, message="Stock adjustment recorded.", data=data)


@router.get("/movements", operation_id="listInventoryMovements", response_model=ApiSuccess[MovementHistory],
            summary="Reconcile stock movements", description=docs.ACCESS + docs.READ +
            " Inclusive Lagos dates. Search is case-insensitive. Counts span all matches, including opening stock. "
            "Zero-change entries such as balance receipts do not affect piece totals. Labels reflect current records.",
            responses=docs.responses("Inventory history loaded.", docs.HISTORY))
async def movements(session: Session, admin: Viewer, response: Response, filters: Annotated[MovementFilters, Query()]):
    response.headers["Cache-Control"] = "private, no-store"
    data = await history(session, filters)
    return ApiSuccess(status=200, message="Inventory history loaded.", data=data)


@router.get("/channels", operation_id="getChannelCollections", response_model=ApiSuccess[list[ChannelData]],
            description=docs.ACCESS + "Requires inventory.reports. Inclusive Lagos dates in order. Read-only gross "
            "collections by receipt date including closed sales. First verified receipt per paid website order. "
            "Separate staff receipts including deposits and balances. No deduction for refunds or returns.",
            responses=docs.responses("Channel collections loaded.", docs.CHANNELS, field="query.date_from"))
async def report(session: Session, admin: Reporter, response: Response,
                 date_from: Annotated[date, Query(description="Inclusive Lagos start date.")],
                 date_to: Annotated[date, Query(description="Inclusive Lagos end date.")]):
    response.headers["Cache-Control"] = "private, no-store"
    data = await channels(session, date_from, date_to)
    return ApiSuccess(status=200, message="Channel collections loaded.", data=data)
