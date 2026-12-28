from decimal import Decimal
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.catalog.models.catalog import Banner, Category, Product, ProductOption
from app.modules.media.models.media import Media, MediaLink
from app.modules.catalog.schemas.catalog import BannerData, CategoryData, ProductData
from app.modules.pricing.services.pricing import calculate_price
from app.integrations.storage import public_url
from app.modules.inventory.services.inventory import held_quantity
from app.modules.catalog.services.gold_options import read_options, save_options
from app.modules.catalog.services.product_content import apply_content, content_maps, preserve_content, save_related, validate_content
from app.modules.catalog.services.variants import read_variants, save_variants, validate_mode, variant_price
from app.modules.catalog.services.sku import allocate_sku, category_code
from app.modules.pricing.services.rate_reads import load_rates
from app.modules.pricing.services.product_policy import effective_pricing

MODELS = {"products": Product, "categories": Category, "banners": Banner}
LINK_FIELDS = {"products": "product_id", "categories": "category_id", "banners": "banner_id"}


def fail(code: str, message: str, status: int = 422, field: str | None = None):
    raise AppError(code=code, message=message, status_code=status,
                   field_errors={field: [message]} if field else None)


async def record(session: AsyncSession, kind: str, identifier: str):
    item = await session.get(MODELS[kind], identifier)
    if item is None:
        fail("NOT_FOUND", "This catalog record was not found.", 404)
    return item


async def rates(session: AsyncSession) -> dict[str, Decimal]:
    return await load_rates(session)


async def images(session: AsyncSession, kind: str, identifier: str):
    rows = (await session.execute(select(MediaLink, Media).join(Media).where(
        getattr(MediaLink, LINK_FIELDS[kind]) == identifier).order_by(MediaLink.position))).all()
    return [{"media_id": media.id, "url": public_url(media.object_key), "alt": link.alt,
             "position": link.position} for link, media in rows]


async def output(session: AsyncSession, kind: str, item, *, public=True):
    data = {column.name: getattr(item, column.name) for column in item.__table__.columns}
    data["images"] = await images(session, kind, item.id)
    if kind == "products":
        guides, related = await content_maps(session, [item], public=public)
        apply_content(data, item, guides, related)
        options = (await session.scalars(select(ProductOption).where(
            ProductOption.product_id == item.id).order_by(ProductOption.position))).all()
        for field in ("sizes", "colors", "gold_karats"):
            data[field] = [option.value for option in options if option.kind == field]
        category = await session.get(Category, item.category_id)
        data["category"] = {"name": category.name, "slug": category.slug}
        choices = await read_options(session, [item.id]) if item.uses_gold_options else []
        data["gold_options"] = [{key: value for key, value in vars(row).items() if key != "product_id"} for row in choices]
        data["variants"] = (await read_variants(session, [item]))[item.id]
        data["display_price"] = variant_price(data["variants"]) if item.variant_revision else calculate_price(item, await rates(session), data["gold_karats"], gold_options=choices)
        return ProductData.model_validate(data)
    return (CategoryData if kind == "categories" else BannerData).model_validate(data)


async def save(session: AsyncSession, kind: str, body, identifier: str | None = None, *, actor_id=None):
    if kind == "products":
        if not identifier and body.is_gold_karat_priced and not body.uses_gold_options:
            fail("GOLD_OPTIONS_REQUIRED", "New gold products require confirmed carat and weight options.", field="uses_gold_options")
    item = None
    held = 0
    if identifier:
        item = await record(session, kind, identifier)
        if kind in ("products", "categories"):
            model = MODELS[kind]
            item = await session.scalar(select(model).where(model.id == identifier)
                .with_for_update().execution_options(populate_existing=True))
        if kind == "products":
            held = await held_quantity(session, identifier)
            if item.availability_mode == "owned_stock" and body.stock < held:
                fail("STOCK_RESERVED", "Stock cannot be reduced below active order reservations.", 409, "stock")
    if kind == "products":
        from app.modules.inventory.services.availability import preserve_availability
        await preserve_availability(session, body, item)
        validate_mode(body, item, held)
    previous_stock = item.stock if kind == "products" and item else 0
    if (kind == "products" and item and not item.uses_gold_options and not body.uses_gold_options
            and not body.variants and item.stock != body.stock and body.expected_stock != item.stock):
        fail("STOCK_CHANGED", "Reload the current stock before changing the piece count.", 409, "expected_stock")
    if kind == "products":
        from app.modules.catalog.services.catalog_publication import publication
        await publication(session, effective_pricing(body, item))
    data = body.model_dump(mode="json", exclude={"images", "sizes", "colors", "gold_karats", "gold_options", "related_product_ids", "expected_stock", "variants", "variant_revision"})
    if kind == "products":
        category = await session.scalar(select(Category).where(Category.id == str(body.category_id)).with_for_update(read=True))
        if not category or (body.status == "active" and not category.is_active):
            fail("INVALID_CATEGORY", "Choose an active category for published products.", field="category_id")
        if not identifier and not category.sku_code:
            fail("CATEGORY_SKU_REQUIRED", "Configure this category's SKU code before adding products.", field="category_id")
        await validate_content(session, body, identifier)
        preserve_content(data, body, item)
    elif kind == "categories":
        data["sku_code"] = category_code(body, item)
    requested_ids = [str(image.media_id) for image in body.images]
    media_rows = (await session.scalars(select(Media).where(Media.id.in_(requested_ids)).with_for_update())).all() if requested_ids else []
    expected_kind = {"products": "product", "categories": "category", "banners": "banner"}[kind]
    if len(set(requested_ids)) != len(requested_ids) or len(media_rows) != len(requested_ids) or any(
        not row.complete or row.kind != expected_kind for row in media_rows
    ):
        fail("INVALID_MEDIA", "Use completed uploads of the correct image type.", field="images")
    item = item or MODELS[kind]()
    previous_gold_mode = getattr(item, "uses_gold_options", False)
    previous_status = getattr(item, "status", None)
    for key, value in data.items():
        setattr(item, key, value)
    session.add(item)
    try:
        if kind == "products" and not item.sku and category.sku_code:
            item.sku = await allocate_sku(session, category.sku_code)
        await session.flush()
        if kind == "products":
            await save_related(session, item, body, creating=identifier is None)
            if body.variants:
                await save_variants(session, item, body, actor_id)
        if kind == "products" and (body.uses_gold_options or previous_gold_mode):
            await save_options(session, item, body, previous_gold_mode,
                allow_fixed=previous_status == "draft" and not body.is_gold_karat_priced)
        field = getattr(MediaLink, LINK_FIELDS[kind])
        await session.execute(delete(MediaLink).where(field == item.id))
        for position, image in enumerate(body.images):
            session.add(MediaLink(media_id=str(image.media_id), alt=image.alt, position=position,
                                  **{LINK_FIELDS[kind]: item.id}))
        if kind == "products":
            await session.execute(delete(ProductOption).where(ProductOption.product_id == item.id))
            for field in ("sizes", "colors", "gold_karats"):
                for position, value in enumerate(getattr(body, field)):
                    session.add(ProductOption(product_id=item.id, kind=field, value=value, position=position))
            if item.stock != previous_stock:
                from app.modules.inventory.services.movements import log
                await log(session, item, previous_stock, "catalog", "Catalogue piece count saved.", actor_id=actor_id)
        await session.commit()
    except IntegrityError:
        await session.rollback()
        if kind == "banners":
            fail("CATALOG_CONFLICT", "A referenced image changed. Refresh and try again.", 409, "images")
        fail("CATALOG_CONFLICT", "This slug is already used or a referenced record has changed.", 409, "slug")
    await session.refresh(item)
    return await output(session, kind, item, public=False)


async def remove(session: AsyncSession, kind: str, identifier: str):
    item = await record(session, kind, identifier)
    if kind == "products":
        item = await session.scalar(select(Product).where(Product.id == identifier).with_for_update())
        if getattr(item, "variant_revision", 0):
            fail("ARCHIVE_REQUIRED", "Archive this product to preserve variant history.", 409)
        if await held_quantity(session, identifier):
            fail("STOCK_RESERVED", "This product has active order reservations and cannot be deleted.", 409)
        from app.modules.inventory.models.ledger import ExternalSale, ExternalSaleLine
        sales = select(ExternalSale.id).where(ExternalSale.product_id == identifier).union_all(
            select(ExternalSaleLine.sale_id).where(ExternalSaleLine.product_id == identifier)
        )
        if await session.scalar(sales.limit(1)):
            fail("ARCHIVE_REQUIRED", "This product has external sales. Archive it instead of deleting it.", 409)
        from app.modules.orders.models.commerce import Reservation
        if await session.scalar(select(Reservation.id).where(Reservation.product_id == identifier,
            Reservation.gold_option_id.is_not(None)).limit(1)):
            fail("ARCHIVE_REQUIRED", "This product has recorded weight-option orders. Archive it instead of deleting it.", 409)
    try:
        await session.delete(item)
        await session.commit()
    except IntegrityError:
        await session.rollback()
        fail("RECORD_IN_USE", "Remove or move the products using this category first.", 409)
    return {"deleted": True}


