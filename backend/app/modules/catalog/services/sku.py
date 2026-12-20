"""Stable category-family codes; allocation shares the caller's transaction."""
from sqlalchemy.dialects.postgresql import insert

from app.core.errors import AppError
from app.modules.catalog.models.content import SkuCounter

FAMILY_CODES = {
    "bracelet": "BR", "bracelets": "BR", "necklace": "NC", "necklaces": "NC",
    "earring": "ER", "earrings": "ER", "ring": "RG", "rings": "RG",
    "pendant": "PD", "pendants": "PD", "anklet": "AN", "anklets": "AN",
    "wristwatch": "WT", "wristwatches": "WT", "watch": "WT", "watches": "WT",
    "jewellery-set": "JS", "jewellery-sets": "JS", "jewelry-set": "JS", "jewelry-sets": "JS",
    "shoe": "SH", "shoes": "SH", "bag": "BG", "bags": "BG",
    "t-shirt": "TS", "t-shirts": "TS",
}


def category_code(body, existing=None):
    current = getattr(existing, "sku_code", None)
    proposed = body.sku_code
    if current and proposed and current != proposed:
        raise AppError(code="SKU_CODE_IMMUTABLE", message="An assigned category SKU code cannot be changed.",
                       status_code=409, field_errors={"sku_code": ["Keep the assigned SKU code."]})
    normalized = body.name.strip().lower().replace(" ", "-")
    return current or proposed or FAMILY_CODES.get(body.slug) or FAMILY_CODES.get(normalized)


async def allocate_sku(session, code: str) -> str:
    statement = insert(SkuCounter).values(code=code, last_value=1)
    statement = statement.on_conflict_do_update(
        index_elements=[SkuCounter.code], set_={"last_value": SkuCounter.last_value + 1}
    ).returning(SkuCounter.last_value)
    number = await session.scalar(statement)
    return f"0210-{code}-{number:04d}"
