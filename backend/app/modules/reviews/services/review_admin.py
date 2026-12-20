from sqlalchemy import select

from app.modules.catalog.models.catalog import Product
from app.modules.identity.models.profile import Profile
from app.modules.reviews.schemas.reviews import AdminReviewData
from app.modules.orders.services.order_images import catalog_thumbnails


async def admin_review_data(session, rows):
    """Batch current metadata; never expose these summaries through public reads."""
    if not rows:
        return []
    customers = {row.id: row for row in (await session.scalars(select(Profile).where(
        Profile.id.in_({review.customer_id for review in rows})))).all()}
    products = {row.id: row for row in (await session.scalars(select(Product).where(
        Product.id.in_({review.product_id for review in rows})))).all()}
    images = await catalog_thumbnails(session, set(products))
    result = []
    for review in rows:
        customer = customers.get(review.customer_id)
        product = products.get(review.product_id)
        name = " ".join(part.strip() for part in (customer.first_name, customer.last_name) if part and part.strip()) if customer else ""
        image_url, image_alt = images.get(review.product_id, (None, None))
        result.append(AdminReviewData.model_validate({**AdminReviewData.model_validate(review, from_attributes=True).model_dump(),
            "customer": {"id": customer.id, "name": name or customer.name or "", "email": customer.email} if customer else None,
            "product": {"id": product.id, "name": product.name, "slug": product.slug,
                        "image_url": image_url, "image_alt": image_alt} if product else None,
        }))
    return result
