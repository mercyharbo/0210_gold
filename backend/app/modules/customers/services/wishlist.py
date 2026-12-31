from collections import defaultdict

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from app.modules.customers.models.account import Wishlist
from app.modules.catalog.models.catalog import Category, Product, ProductOption
from app.modules.catalog.services.catalog_filters import available_stock_expression
from app.modules.catalog.services.gold_options import read_options
from app.modules.catalog.services.variants import read_variants, variant_price
from app.modules.catalog.schemas.catalog import PriceData
from app.modules.pricing.services.rate_reads import load_rates
from app.modules.media.models.media import Media, MediaLink
from app.modules.customers.services.account import page_rows
from app.modules.orders.services.commerce_common import reject
from app.modules.pricing.services.pricing import calculate_price
from app.integrations.storage import public_url


async def membership(session, customer_id, product_id, add):
    if add:
        product = await session.scalar(select(Product).join(Category).where(Product.id == product_id,
            Product.status == "active", Category.is_active.is_(True)))
        if not product:
            reject("PRODUCT_NOT_FOUND", "Product was not found.", 404)
        changed = await session.scalar(insert(Wishlist).values(customer_id=customer_id, product_id=product_id)
            .on_conflict_do_nothing(index_elements=[Wishlist.customer_id, Wishlist.product_id]).returning(Wishlist.product_id))
    else:
        changed = await session.scalar(delete(Wishlist).where(Wishlist.customer_id == customer_id,
            Wishlist.product_id == product_id).returning(Wishlist.product_id))
    await session.commit()
    return {"changed": int(changed is not None)}


async def listing(session, customer_id, page, page_size, product_ids=None):
    query = select(Wishlist).where(Wishlist.customer_id == customer_id).order_by(Wishlist.created_at.desc(), Wishlist.product_id)
    if product_ids:
        query = query.where(Wishlist.product_id.in_([str(value) for value in product_ids]))
    rows, meta = await page_rows(session, query, page, page_size)
    ids = [row.product_id for row in rows]
    if not ids:
        return {**meta, "items": []}

    records = await session.execute(
        select(Product, Category.is_active, available_stock_expression())
        .join(Category).where(Product.id.in_(ids))
    )
    products = {product.id: (product, active, remaining) for product, active, remaining in records}
    listed = [product for product, active, _ in products.values() if active and product.status == "active"]
    ids = [product.id for product in listed]
    rates = await load_rates(session)
    options = (await session.scalars(select(ProductOption).where(ProductOption.product_id.in_(ids),
        ProductOption.kind == "gold_karats"))).all()
    media = (await session.execute(select(MediaLink, Media).join(Media).where(MediaLink.product_id.in_(ids))
        .order_by(MediaLink.position, MediaLink.id))).all()
    images = {}
    for link, image in media:
        images.setdefault(link.product_id, (public_url(image.object_key), link.alt))
    karats = defaultdict(list)
    for option in options:
        karats[option.product_id].append(option.value)
    variants = await read_variants(session, listed)
    gold = defaultdict(list)
    for option in await read_options(session, [item.id for item in listed if item.uses_gold_options]):
        gold[option.product_id].append(option)

    items = []
    for row in rows:
        if row.product_id not in products:
            continue
        product, active, remaining = products[row.product_id]
        visible = active and product.status == "active"
        choices = variants[product.id]
        if not visible:
            price = PriceData(amount=None, available=False, reason="PRODUCT_UNAVAILABLE")
        elif product.variant_revision:
            price = variant_price(choices)
        else:
            price = calculate_price(product, rates, karats[product.id], gold_options=gold[product.id])
        available = visible and remaining > 0 and price.available and (price.amount or 0) > 0
        image_url, image_alt = images.get(product.id, (None, None))
        items.append({
            "product_id": product.id, "name": product.name if visible else "Unavailable product",
            "slug": product.slug if visible else "", "listed": visible,
            "availability_mode": product.availability_mode if visible else None,
            "starting_from": visible and product.pricing_type == "starting_from",
            "available_variants": sum(choice.available for choice in choices) if available else 0,
            "display_price": price, "image_url": image_url, "image_alt": image_alt,
            "available": available, "created_at": row.created_at,
        })
    return {**meta, "items": items}
