"""Bounded catalog reads: sort and paginate in PostgreSQL, then load associations in batches."""
from sqlalchemy import func, select

from app.modules.catalog.models.catalog import Category, Product, ProductOption
from app.modules.media.models.media import Media, MediaLink
from app.modules.catalog.schemas.catalog import ProductData, ProductListItem
from app.modules.pricing.services.pricing import calculate_price
from app.integrations.storage import public_url
from app.modules.catalog.schemas.catalog_filters import ProductFilters
from app.modules.catalog.services.catalog_filters import available_stock_expression, product_query, product_ordering
from app.modules.catalog.services.variants import read_variants, variant_price
from app.modules.catalog.services.gold_options import read_options
from app.modules.catalog.services.product_content import apply_content, content_maps
from app.modules.pricing.services.rate_reads import load_rates


async def product_page(session, *, public=True, filters: ProductFilters | None = None):
    filters = filters or ProductFilters()
    page, page_size = filters.page, filters.page_size
    query = product_query(filters, public=public)
    total = await session.scalar(select(func.count()).select_from(query.subquery()))
    ordering = product_ordering(filters)
    page_query = query.add_columns((available_stock_expression() > 0).label("in_stock"))
    rows = (await session.execute(page_query.order_by(ordering, Product.id).offset((page - 1) * page_size).limit(page_size))).all()
    if not rows:
        return {"items": [], "total": total, "page": page, "page_size": page_size}
    items = await product_data(session, [product for product, _ in rows], public=public,
                               availability={product.id: available for product, available in rows})
    return {"items": items, "total": total, "page": page, "page_size": page_size}


async def product_data(session, products, *, public=True, availability=None):
    ids = [product.id for product in products]
    options = (await session.scalars(select(ProductOption).where(ProductOption.product_id.in_(ids)).order_by(ProductOption.position))).all()
    media = (await session.execute(select(MediaLink, Media).join(Media).where(
        MediaLink.product_id.in_(ids)).order_by(MediaLink.position))).all()
    categories = {row.id: row for row in (await session.scalars(select(Category).where(
        Category.id.in_({product.category_id for product in products})))).all()}
    rates = await load_rates(session)
    gold = await read_options(session, [product.id for product in products if product.uses_gold_options])
    variants = await read_variants(session, products)
    items = []
    guides, related = await content_maps(session, products, public=public)
    for product in products:
        data = {column.name: getattr(product, column.name) for column in product.__table__.columns}
        apply_content(data, product, guides, related)
        for field in ("sizes", "colors", "gold_karats"):
            data[field] = [option.value for option in options if option.product_id == product.id and option.kind == field]
        data["images"] = [{"media_id": image.id, "url": public_url(image.object_key), "alt": link.alt,
                           "position": link.position} for link, image in media if link.product_id == product.id]
        category_row = categories[product.category_id]
        data["category"] = {"name": category_row.name, "slug": category_row.slug}
        choices = [row for row in gold if row.product_id == product.id]
        data["gold_options"] = [{key: value for key, value in vars(row).items() if key != "product_id"} for row in choices]
        data["variants"] = variants[product.id]
        data["display_price"] = variant_price(data["variants"]) if product.variant_revision else calculate_price(product, rates, data["gold_karats"], gold_options=choices)
        if availability is None:
            items.append(ProductData.model_validate(data))
        else:
            items.append(ProductListItem(**data, in_stock=availability[product.id]))
    return items
