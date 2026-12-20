"""Bounded, explainable recommendations; no behavioural tracking or personal data."""
from sqlalchemy import case, or_, select

from app.modules.catalog.models.catalog import Category, Product
from app.modules.catalog.models.content import RelatedProduct
from app.modules.catalog.services.catalog_filters import available_stock_expression, display_price_expression
from app.modules.catalog.services.catalog_page import product_data


def compatible(source, candidate):
    if not source.audiences or not candidate.audiences:
        return True
    wanted, offered = set(source.audiences), set(candidate.audiences)
    if "children" in wanted and wanted <= {"children", "unisex"}:
        return "children" in offered
    if offered == {"children"}:
        return "children" in wanted
    return bool(wanted & offered) or "unisex" in wanted or "unisex" in offered


def eligible(source):
    price = display_price_expression()
    return select(Product).join(Category).where(
        Product.id != source.id, Product.status == "active", Category.is_active.is_(True),
        available_stock_expression() > 0, price.is_not(None), price > 0,
    )


async def recommendations(session, source, limit):
    curated = (await session.scalars(eligible(source).join(
        RelatedProduct, RelatedProduct.related_product_id == Product.id
    ).where(RelatedProduct.product_id == source.id).order_by(RelatedProduct.position, Product.id).limit(12))).all()
    selected = [row for row in curated if compatible(source, row)]
    identifiers = [source.id, *[row.id for row in selected]]
    if len(selected) < limit:
        similar = Product.category_id == source.category_id
        if source.product_type != "other":
            similar = or_(similar, Product.product_type == source.product_type)
        candidates = (await session.scalars(eligible(source).where(similar, Product.id.not_in(identifiers)).order_by(
            case((Product.category_id == source.category_id, 0), else_=1), Product.created_at.desc(), Product.id
        ).limit(48))).all()
        selected.extend(row for row in candidates if compatible(source, row))
    if not selected:
        return []
    data = await product_data(session, selected[:limit])
    return [row for row in data if row.display_price.available and (row.display_price.amount or 0) > 0]
