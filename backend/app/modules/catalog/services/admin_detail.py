"""Read one product and its curated selection using bounded catalog queries."""
from sqlalchemy import select

from app.modules.catalog.models.catalog import Category, Product
from app.modules.catalog.models.content import RelatedProduct
from app.modules.catalog.schemas.admin_detail import AdminProductDetail, RelatedProductSummary
from app.modules.catalog.services.catalog import record
from app.modules.catalog.services.catalog_page import product_data
from app.modules.inventory.services.inventory import held_quantity


async def admin_product_detail(session, identifier: str) -> AdminProductDetail:
    item = await record(session, "products", identifier)
    category = await session.get(Category, item.category_id)
    targets = (await session.scalars(
        select(Product).join(RelatedProduct, RelatedProduct.related_product_id == Product.id)
        .where(RelatedProduct.product_id == identifier)
        .order_by(RelatedProduct.position, Product.id).limit(12)
    )).all()
    product, *related = await product_data(session, [item, *targets], public=False)

    available = None
    if item.availability_mode == "owned_stock":
        if item.uses_gold_options:
            available = sum(row.available_stock for row in product.gold_options)
        elif item.variant_revision:
            available = sum(row.available_stock for row in product.variants)
        else:
            available = max(0, item.stock - await held_quantity(session, identifier))

    summaries = [
        RelatedProductSummary(
            id=row.id, name=row.name, sku=row.sku, status=row.status,
            image=row.images[0] if row.images else None,
            pricing_type=row.pricing_type, display_price=row.display_price,
        )
        for row in related
    ]
    return AdminProductDetail(
        **product.model_dump(), available_stock=available,
        storefront_visible=item.status == "active" and category.is_active,
        related_products=summaries,
    )
