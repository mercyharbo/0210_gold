from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.errors import AppError
from app.modules.checkout.schemas.checkout import CartQuoteBody
from app.modules.checkout.services.quotes import price_cart
from app.modules.inventory.models.ledger import ExternalSale, Movement
from app.modules.inventory.schemas.ledger import Adjustment, CloseBody, MovementData, SaleBody, SaleData
from app.modules.inventory.services.inventory import lock_products
from app.modules.inventory.services.movements import change_stock, log, option_for
from app.modules.orders.models.commerce import new_id
from app.modules.orders.services.commerce_common import advisory, digest, reject


async def product_for(session, identifier):
    product = (await lock_products(session, [str(identifier)])).get(str(identifier))
    if not product:
        reject("PRODUCT_NOT_FOUND", "Product was not found.", 404)
    return product


async def create(session, body, fields):
    item = body.item
    product = await product_for(session, item.product_id)
    if product.availability_mode != body.availability_mode:
        reject("STOCK_SOURCE_CHANGED", "Review the current product sourcing before recording this sale.")
    try:
        option = await option_for(session, product, item.gold_option_id, item.variant_id)
        quote, _ = await price_cart(session, CartQuoteBody(items=[item]), {product.id: product})
    except AppError as error:
        if error.field_errors:
            error.field_errors = {"item." + field.removeprefix("items.0."): messages
                                  for field, messages in error.field_errors.items()}
        raise
    line = quote["items"][0]
    snapshot = {key: line.get(key) for key in ("name", "sku", "availability_mode", "weight_grams", "karat", "size", "color")}
    snapshot["variant_sku"] = line.get("variant_sku")
    snapshot["unit_price"] = format(body.unit_price, ".2f")
    before = product.stock
    if body.availability_mode == "owned_stock":
        await change_stock(session, product, option, -item.quantity)
    total = body.unit_price * item.quantity
    sale = ExternalSale(id=new_id(), product_id=product.id, gold_option_id=line.get("gold_option_id"),
                        variant_id=line.get("variant_id"),
                        channel=body.channel, reference=body.reference.upper(), snapshot=snapshot,
                        quantity=item.quantity, total=total, collected=body.amount,
                        status="completed" if body.amount == total else "deposit")
    session.add(sale)
    await session.flush()
    await log(session, product, before, "sale", "External sale recorded.", sale_id=sale.id,
              variant_id=sale.variant_id, gold_option_id=sale.gold_option_id, amount=body.amount, receipt=body.receipt.upper(), **fields)
    return sale


async def update(session, identifier, body, fields):
    sale = await session.scalar(select(ExternalSale).where(ExternalSale.id == identifier)
                                .with_for_update().execution_options(populate_existing=True))
    if not sale:
        reject("SALE_NOT_FOUND", "External sale was not found.", 404)
    product = await product_for(session, sale.product_id)
    before = product.stock
    fields.update(sale_id=sale.id, gold_option_id=sale.gold_option_id, variant_id=sale.variant_id)
    if isinstance(body, CloseBody):
        required = "deposit" if body.action == "cancelled" else "completed"
        if sale.status != required:
            reject("SALE_STATE_CONFLICT", "Cancel an open deposit or return a completed sale only once.")
        if body.restock:
            if sale.snapshot["availability_mode"] != "owned_stock":
                reject("STOCK_SOURCE_CHANGED", "Supplier sales cannot restore owned stock.")
            option = await option_for(session, product, sale.gold_option_id, sale.variant_id)
            await change_stock(session, product, option, sale.quantity)
        sale.status = body.action
        await log(session, product, before, body.action, body.reason, **fields)
    else:
        if sale.status != "deposit" or sale.collected + body.amount > sale.total:
            reject("BALANCE_CONFLICT", "Record no more than the outstanding balance of an open deposit.")
        sale.collected += body.amount
        if sale.collected == sale.total:
            sale.status = "completed"
        await log(session, product, before, "balance", "External balance payment recorded.",
                  amount=body.amount, receipt=body.receipt.upper(), **fields)
    return sale


async def adjust(session, body, fields):
    product = await product_for(session, body.product_id)
    option = await option_for(session, product, body.gold_option_id, body.variant_id)
    before = product.stock
    await change_stock(session, product, option, body.change)
    return await log(session, product, before, body.kind, body.reason,
                     gold_option_id=option.id if body.gold_option_id else None,
                     variant_id=option.id if body.variant_id else None, **fields)


async def write(session, body, key, actor, identifier=None):
    fingerprint = digest([actor, type(body).__name__, identifier, body.model_dump(mode="json")])
    await advisory(session, f"inventory:{key}")
    existing = await session.scalar(select(Movement).where(Movement.request_key == key))
    model = MovementData if isinstance(body, Adjustment) else SaleData
    if existing:
        if existing.request_hash != fingerprint:
            reject("IDEMPOTENCY_CONFLICT", "This inventory key was already used for a different request.")
        row = await session.get(ExternalSale, existing.sale_id) if existing.sale_id else existing
        return model.model_validate(row, from_attributes=True)
    fields = dict(actor_id=actor, request_key=key, request_hash=fingerprint)
    try:
        if isinstance(body, SaleBody):
            row = await create(session, body, fields)
        elif isinstance(body, Adjustment):
            row = await adjust(session, body, fields)
        else:
            row = await update(session, identifier, body, fields)
        await session.flush()
        data = model.model_validate(row, from_attributes=True)
        await session.commit()
        return data
    except IntegrityError:
        await session.rollback()
        reject("INVENTORY_CONFLICT", "This sale or receipt reference already exists, or the inventory changed.")
