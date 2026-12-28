"""One receipt and one outstanding balance per sale, with separate stock movements."""
from datetime import timezone
from decimal import Decimal

from sqlalchemy import select

from app.core.errors import AppError
from app.modules.checkout.schemas.checkout import CartQuoteBody
from app.modules.checkout.services.quotes import price_cart
from app.modules.inventory.models.ledger import ExternalSale, ExternalSaleLine
from app.modules.inventory.schemas.ledger import CloseBody, SaleBatch, SaleData
from app.modules.inventory.services.inventory import lock_products
from app.modules.inventory.services.movements import change_stock, log, option_for
from app.modules.orders.models.commerce import new_id
from app.modules.orders.services.commerce_common import reject


def sale_data(sale):
    # Before 0026 all selection fields lived directly on the sale.
    lines = [
        dict(product_id=line.product_id, variant_id=line.variant_id, gold_option_id=line.gold_option_id,
             quantity=line.quantity, snapshot=line.snapshot,
             line_total=Decimal(line.snapshot["unit_price"]) * line.quantity)
        for line in sale.lines or [sale]
    ]
    header = {key: getattr(sale, key) for key in SaleData.model_fields if key != "lines"}
    # SQLite returns UTC server timestamps without their offset.
    if sale.created_at.tzinfo is None:
        header["created_at"] = sale.created_at.replace(tzinfo=timezone.utc)
    return SaleData(**header, lines=lines)


def receipt_fields(fields, index):
    # Only the first movement owns the unique request key and receipt.
    return fields if index == 0 else {"actor_id": fields["actor_id"]}


def item_errors(error, batch):
    if not error.field_errors:
        return
    mapped = {}
    for key, messages in error.field_errors.items():
        parts = key.split(".", 2)
        if len(parts) == 3 and parts[0] == "items":
            prefix = f"items.{parts[1]}." if batch else ""
            key = f"{prefix}item.{parts[2]}"
        mapped[key] = messages
    error.field_errors = mapped


async def create(session, body, fields):
    batch = isinstance(body, SaleBatch)
    entries = body.items if batch else [body]
    products = await lock_products(session, {str(entry.item.product_id) for entry in entries})
    for index, entry in enumerate(entries):
        product = products.get(str(entry.item.product_id))
        prefix = f"items.{index}." if batch else ""
        if not product:
            reject("PRODUCT_NOT_FOUND", "Product was not found.", 404, prefix + "item.product_id")
        if product.availability_mode != entry.availability_mode:
            reject("STOCK_SOURCE_CHANGED", "Review the current product sourcing before recording this sale.",
                   409, prefix + "availability_mode")
    try:
        cart = CartQuoteBody(items=[entry.item for entry in entries])
        quote, _ = await price_cart(session, cart, products)
    except AppError as error:
        item_errors(error, batch)
        raise

    lines = []
    total = Decimal(0)
    for index, (entry, selection) in enumerate(zip(entries, quote["items"], strict=True)):
        snapshot = {key: selection.get(key) for key in (
            "name", "sku", "variant_sku", "availability_mode", "weight_grams", "karat", "size", "color",
        )}
        snapshot["unit_price"] = format(entry.unit_price, ".2f")
        total += entry.unit_price * entry.item.quantity
        lines.append(ExternalSaleLine(
            position=index, product_id=selection["product_id"], variant_id=selection.get("variant_id"),
            gold_option_id=selection.get("gold_option_id"), quantity=entry.item.quantity, snapshot=snapshot,
        ))

    first = lines[0]
    sale = ExternalSale(
        id=new_id(), product_id=first.product_id, gold_option_id=first.gold_option_id, variant_id=first.variant_id,
        channel=body.channel, reference=body.reference.upper(), quantity=first.quantity, snapshot=first.snapshot,
        customer=body.customer.model_dump(exclude_none=True) if batch and body.customer else None,
        total=total, collected=body.amount, status="completed" if body.amount == total else "deposit", lines=lines,
    )
    session.add(sale)
    await session.flush()
    for index, line in enumerate(lines):
        product = products[line.product_id]
        before = product.stock
        if line.snapshot["availability_mode"] == "owned_stock":
            option = await option_for(session, product, line.gold_option_id, line.variant_id)
            await change_stock(session, product, option, -line.quantity)
        movement = receipt_fields(fields, index)
        if index == 0:
            movement = dict(movement, amount=body.amount, receipt=body.receipt.upper())
        await log(session, product, before, "sale", "External sale recorded.", sale_id=sale.id,
                  variant_id=line.variant_id, gold_option_id=line.gold_option_id, **movement)
    return sale


async def close_sale(session, sale, body, fields):
    required = "deposit" if body.action == "cancelled" else "completed"
    if sale.status != required:
        reject("SALE_STATE_CONFLICT", "Cancel an open deposit or return a completed sale only once.")
    lines = sale.lines or [sale]
    if body.restock and not any(line.snapshot["availability_mode"] == "owned_stock" for line in lines):
        reject("STOCK_SOURCE_CHANGED", "Supplier sales cannot restore owned stock.")
    products = await lock_products(session, {line.product_id for line in lines})
    for index, line in enumerate(lines):
        product = products[line.product_id]
        before = product.stock
        if body.restock and line.snapshot["availability_mode"] == "owned_stock":
            option = await option_for(session, product, line.gold_option_id, line.variant_id)
            await change_stock(session, product, option, line.quantity)
        await log(session, product, before, body.action, body.reason, sale_id=sale.id,
                  gold_option_id=line.gold_option_id, variant_id=line.variant_id, **receipt_fields(fields, index))
    sale.status = body.action


async def update(session, identifier, body, fields):
    sale = await session.scalar(select(ExternalSale).where(ExternalSale.id == identifier)
                                .with_for_update().execution_options(populate_existing=True))
    if not sale:
        reject("SALE_NOT_FOUND", "External sale was not found.", 404)
    expected = getattr(body, "expected_collected", None)
    if expected is not None and expected != sale.collected:
        reject("SALE_CHANGED", "A payment was recorded since you reviewed this sale. Refresh and check the balance.")
    if isinstance(body, CloseBody):
        await close_sale(session, sale, body, fields)
    else:
        if sale.status != "deposit" or sale.collected + body.amount > sale.total:
            reject("BALANCE_CONFLICT", "Record no more than the outstanding balance of an open deposit.")
        sale.collected += body.amount
        if sale.collected == sale.total:
            sale.status = "completed"
        product = (await lock_products(session, [sale.product_id]))[sale.product_id]
        await log(session, product, product.stock, "balance", "External balance payment recorded.",
                  amount=body.amount, receipt=body.receipt.upper(), sale_id=sale.id,
                  gold_option_id=sale.gold_option_id, variant_id=sale.variant_id, **fields)
    return sale
