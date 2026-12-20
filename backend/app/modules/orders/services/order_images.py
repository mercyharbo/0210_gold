from sqlalchemy import select
from urllib.parse import urlsplit

from app.modules.media.models.media import Media, MediaLink
from app.modules.catalog.models.variant import Variant
from app.integrations.storage import public_url


async def catalog_thumbnails(session, identifiers, variant_ids=()):
    """One bounded media read for current catalog thumbnails, with stable selection."""
    images = {}
    gallery = {}
    if identifiers:
        rows = (await session.execute(select(MediaLink, Media).join(Media).where(
            MediaLink.product_id.in_(identifiers), Media.complete.is_(True), Media.kind == "product"
        ).order_by(MediaLink.position, MediaLink.id))).all()
        for link, image in rows:
            url = public_url(image.object_key)
            destination = urlsplit(url)
            if destination.scheme in {"http", "https"} and destination.netloc:
                images.setdefault(link.product_id, (url, link.alt))
                if variant_ids:
                    gallery[(link.product_id, image.id)] = (url, link.alt)
    if variant_ids:
        variants = (await session.scalars(select(Variant).where(
            Variant.id.in_(variant_ids), Variant.product_id.in_(identifiers), Variant.is_active.is_(True)))).all()
        for row in variants:
            for identifier in row.image_ids:
                key = (row.product_id, identifier)
                if key in gallery:
                    images[(row.product_id, row.id)] = gallery[key]
                    break
    return images


async def admin_item_images(session, items):
    """Enrich copied snapshots with current catalog thumbnails, never purchase-time claims."""
    variants = {item.snapshot["variant_id"] for item in items if item.snapshot.get("variant_id")}
    images = await catalog_thumbnails(session, {item.product_id for item in items if item.product_id}, variants)
    result = []
    for item in items:
        key = (item.product_id, item.snapshot.get("variant_id"))
        url, alt = images.get(key, images.get(item.product_id, (None, None)))
        result.append({**item.snapshot, "image_url": url, "image_alt": alt})
    return result
