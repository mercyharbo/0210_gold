from collections import defaultdict
from uuid import uuid4

from sqlalchemy import func, select

from app.modules.catalog.models.variant import Variant
from app.modules.catalog.schemas.catalog import PriceData
from app.modules.catalog.schemas.variants import VariantData
from app.modules.orders.models.commerce import Reservation
from app.modules.orders.services.commerce_common import now, reject


def variant_holds(ids):
    return select(Reservation.variant_id, func.sum(Reservation.quantity).label("held")).where(
        Reservation.product_id.in_(ids), Reservation.variant_id.is_not(None),
        Reservation.status == "held", Reservation.expires_at > now()).group_by(Reservation.variant_id)


async def read_variants(session, products):
    indexed = {p.id: p for p in products if getattr(p, "variant_revision", 0)}
    result = defaultdict(list)
    if not indexed:
        return result
    holds = variant_holds(list(indexed)).subquery()
    query = select(Variant, holds.c.held).outerjoin(holds, holds.c.variant_id == Variant.id).where(
        Variant.product_id.in_(list(indexed)), Variant.is_active.is_(True)).order_by(Variant.sku)
    for row, held in (await session.execute(query)).all():
        product = indexed[row.product_id]
        supplier = product.availability_mode == "supplier"
        remaining = 0 if supplier else max(0, row.stock - (held or 0))
        result[row.product_id].append(VariantData(
            id=row.id, sku=row.sku, size=row.size or None, color=row.color or None, price=row.price,
            stock=row.stock, image_ids=row.image_ids, available_stock=remaining,
            available=product.supplier_available if supplier else remaining > 0))
    return result


def variant_price(rows, identifier=None):
    if identifier:
        rows = [row for row in rows if row.id == identifier]
        if not rows:
            reject("INVALID_VARIANT", "Choose a current variant for this product.", 422, "variant_id")
    price = min((int(row.price) for row in rows if row.available), default=None)
    return PriceData(amount=price, available=price is not None, reason=None if price else "VARIANT_UNAVAILABLE")


def validate_mode(body, product, held):
    revision = product.variant_revision if product else 0
    if revision and not body.variants:
        reject("VARIANTS_REQUIRED", "Keep the complete variant list when editing this product.", 409, "variants")
    if body.variant_revision != revision:
        reject("VARIANTS_CHANGED", "Reload this product before editing variants.", 409, "variant_revision")
    if body.variants and product and not revision:
        if product.status != "draft" or product.is_gold_karat_priced or product.uses_gold_options:
            reject("VARIANT_MODE_LOCKED", "Convert only an existing configured-price draft.", 409, "variants")
        if held or body.expected_stock != product.stock or body.stock != product.stock:
            reject("STOCK_CHANGED", "Confirm and distribute all current pieces after holds clear.", 409, "expected_stock")


async def save_variants(session, product, body, actor_id):
    if not product.sku:
        reject("CATEGORY_SKU_REQUIRED", "Configure a category SKU code before adding variants.", 422, "variants")
    query = select(Variant).where(Variant.product_id == product.id).order_by(Variant.id).with_for_update()
    rows = (await session.scalars(query.execution_options(populate_existing=True))).all()
    existing = {(row.size, row.color): row for row in rows}
    holds = dict((await session.execute(variant_holds([product.id]))).all())
    selected = set()
    sequence = len(rows)
    for index, choice in enumerate(body.variants):
        pair = (choice.size or "", choice.color or "")
        row = existing.get(pair)
        expected_id = row.id if row and row.is_active else None
        if (str(choice.id) if choice.id else None) != expected_id:
            reject("INVALID_VARIANT", "Keep the original ID and dimensions of each saved variant.",
                   422, f"variants.{index}.id")
        if row is None:
            sequence += 1
            row = Variant(id=str(uuid4()), product_id=product.id, size=pair[0], color=pair[1],
                          sku=f"{product.sku}-{sequence:02d}", stock=0)
            session.add(row)
        if product.availability_mode == "owned_stock" and choice.stock < holds.get(row.id, 0):
            reject("STOCK_RESERVED", "Stock cannot drop below active variant holds.", 409, f"variants.{index}.stock")
        if choice.stock != row.stock:
            from app.modules.inventory.services.movements import log
            await log(session, product, product.stock, "catalog",
                      f"Variant count changed from {row.stock} to {choice.stock}.",
                      variant_id=row.id, actor_id=actor_id)
        row.price, row.stock, row.is_active = choice.price, choice.stock, True
        row.image_ids = [str(key) for key in choice.image_ids]
        selected.add(row.id)
    for row in rows:
        if row.is_active and row.id not in selected:
            if row.stock or holds.get(row.id):
                reject("VARIANT_IN_USE", "Clear this variant's stock and holds before retiring it.", 409, "variants")
            row.is_active = False
    product.variant_revision += 1
