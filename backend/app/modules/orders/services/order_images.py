from sqlalchemy import select
from urllib.parse import urlsplit

from app.modules.media.models.media import Media, MediaLink
from app.integrations.storage import public_url


async def catalog_thumbnails(session, identifiers):
    """One bounded media read for current catalog thumbnails, with stable selection."""
    images = {}
    if identifiers:
        rows = (await session.execute(select(MediaLink, Media).join(Media).where(
            MediaLink.product_id.in_(identifiers), Media.complete.is_(True), Media.kind == "product"
        ).order_by(MediaLink.position, MediaLink.id))).all()
        for link, image in rows:
            url = public_url(image.object_key)
            destination = urlsplit(url)
            if destination.scheme in {"http", "https"} and destination.netloc:
                images.setdefault(link.product_id, (url, link.alt))
    return images


async def admin_item_images(session, items):
    """Enrich copied snapshots with current catalog thumbnails, never purchase-time claims."""
    images = await catalog_thumbnails(session, {item.product_id for item in items if item.product_id})
    return [
        {**item.snapshot, "image_url": images.get(item.product_id, (None, None))[0],
         "image_alt": images.get(item.product_id, (None, None))[1]}
        for item in items
    ]
