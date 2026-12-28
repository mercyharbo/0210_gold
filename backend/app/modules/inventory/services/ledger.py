from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.errors import AppError
from app.modules.inventory.schemas.adjustment import REASONS
from app.modules.inventory.services.external_sales import create, sale_data, update
from app.modules.inventory.models.ledger import ExternalSale, Movement
from app.modules.inventory.schemas.ledger import Adjustment, BalancePayment, CloseBody, MovementData, SaleBatch, SaleBody
from app.modules.inventory.services.inventory import lock_products
from app.modules.inventory.services.movements import change_stock, log, option_for
from app.modules.orders.services.commerce_common import advisory, digest, reject


async def product_for(session, identifier):
    product = (await lock_products(session, [str(identifier)])).get(str(identifier))
    if not product:
        reject("PRODUCT_NOT_FOUND", "Product was not found.", 404)
    return product


async def adjust(session, body, fields):
    product = await product_for(session, body.product_id)
    option = await option_for(session, product, body.gold_option_id, body.variant_id)
    if product.stock != body.expected_stock or (option and option.stock != body.expected_option_stock):
        reject("STOCK_CHANGED", "Stock changed. Refresh inventory and review the new counts before saving.", 409)
    before = product.stock
    await change_stock(session, product, option, body.change)
    return await log(session, product, before, body.kind, body.reason or REASONS[body.reason_code],
                     reason_code=body.reason_code,
                     gold_option_id=option.id if body.gold_option_id else None,
                     variant_id=option.id if body.variant_id else None, **fields)


async def write(session, body, key, actor, identifier=None):
    # Preserve pre-F17 fingerprints for retries from older clients.
    kind = "Collection" if isinstance(body, BalancePayment) else type(body).__name__
    payload = body.model_dump(mode="json")
    if payload.get("expected_collected") is None:
        payload.pop("expected_collected", None)
    fingerprint = digest([actor, kind, identifier, payload])
    await advisory(session, f"inventory:{key}")
    existing = await session.scalar(select(Movement).where(Movement.request_key == key))
    adjustment = isinstance(body, Adjustment)
    if existing:
        if existing.request_hash != fingerprint:
            reject("IDEMPOTENCY_CONFLICT", "This inventory key was already used for a different request.")
        row = await session.get(ExternalSale, existing.sale_id) if existing.sale_id else existing
        return MovementData.model_validate(row, from_attributes=True) if adjustment else sale_data(row)
    fields = dict(actor_id=actor, request_key=key, request_hash=fingerprint)
    try:
        if isinstance(body, (SaleBody, SaleBatch)):
            row = await create(session, body, fields)
        elif isinstance(body, Adjustment):
            row = await adjust(session, body, fields)
        else:
            row = await update(session, identifier, body, fields)
        await session.flush()
        data = MovementData.model_validate(row, from_attributes=True) if adjustment else sale_data(row)
        await session.commit()
        return data
    except AppError:
        if isinstance(body, (SaleBatch, CloseBody)):
            await session.rollback()
        raise
    except IntegrityError:
        await session.rollback()
        reject("INVENTORY_CONFLICT", "This sale or receipt reference already exists, or the inventory changed.")
