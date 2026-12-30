from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.storage import public_url
from app.modules.catalog.models.catalog import Category, Product
from app.modules.catalog.schemas.public_category import PublicCategory
from app.modules.media.models.media import Media, MediaLink


async def public_categories(session: AsyncSession) -> list[PublicCategory]:
    counts = select(Product.category_id, func.count().label("total")).where(
        Product.status == "active"
    ).group_by(Product.category_id).subquery()
    query = select(Category, func.coalesce(counts.c.total, 0)).outerjoin(
        counts, counts.c.category_id == Category.id
    ).where(Category.is_active.is_(True)).order_by(Category.sort_order, Category.name, Category.id)
    rows = (await session.execute(query)).all()
    if not rows:
        return []

    covers = {}
    media = select(MediaLink, Media).join(Media).where(
        MediaLink.category_id.in_([category.id for category, _ in rows])
    ).order_by(MediaLink.position, MediaLink.id)
    for link, image in (await session.execute(media)).all():
        if link.category_id not in covers:
            covers[link.category_id] = [{
                "media_id": image.id, "url": public_url(image.object_key),
                "alt": link.alt, "position": link.position,
            }]

    return [
        PublicCategory(
            **{column.name: getattr(category, column.name) for column in Category.__table__.columns},
            images=covers.get(category.id, []), product_count=count,
        )
        for category, count in rows
    ]
