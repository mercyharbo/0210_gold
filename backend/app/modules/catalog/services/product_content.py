"""Validate content references and hydrate guidance without per-product queries."""
from sqlalchemy import delete, select

from app.core.errors import AppError
from app.modules.catalog.models.catalog import Product
from app.modules.catalog.models.content import ProductGuide, RelatedProduct
from app.modules.catalog.schemas.content import GuideData, ProductContent
from app.modules.pricing.schemas.gold import GoldAdjustments


GUIDE_FIELDS = {
    "care_guide_id": "care",
    "size_guide_id": "sizing",
    "authenticity_guide_id": "authenticity",
}


def invalid(field, message):
    raise AppError(code="INVALID_PRODUCT_CONTENT", message=message, status_code=422,
                   field_errors={field: [message]})


def preserve_content(data, body, existing):
    if existing is None:
        return
    for field in (*ProductContent.model_fields, *GoldAdjustments.model_fields):
        if field != "related_product_ids" and field not in body.model_fields_set:
            data.pop(field, None)


async def validate_content(session, body, identifier=None):
    for field, kind in GUIDE_FIELDS.items():
        reference = getattr(body, field)
        if reference:
            guide = await session.scalar(select(ProductGuide).where(ProductGuide.id == str(reference)).with_for_update())
            if not guide or guide.kind != kind:
                invalid(field, f"Choose an existing {kind} guide.")
    references = [str(value) for value in body.related_product_ids]
    if identifier in references:
        invalid("related_product_ids", "A product cannot suggest itself.")
    if references:
        found = list((await session.scalars(select(Product.id).where(Product.id.in_(references)))).all())
        if len(found) != len(references):
            invalid("related_product_ids", "Choose existing related products.")


async def save_related(session, product, body, *, creating):
    if not creating and "related_product_ids" not in body.model_fields_set:
        return
    await session.execute(delete(RelatedProduct).where(RelatedProduct.product_id == product.id))
    for position, identifier in enumerate(body.related_product_ids):
        session.add(RelatedProduct(product_id=product.id, related_product_id=str(identifier), position=position))


async def content_maps(session, products, *, public=True):
    guide_ids = {
        reference for product in products for field in GUIDE_FIELDS
        if (reference := getattr(product, field))
    }
    guides = {}
    if guide_ids:
        query = select(ProductGuide).where(ProductGuide.id.in_(guide_ids))
        if public:
            query = query.where(ProductGuide.is_active.is_(True))
        guides = {row.id: GuideData.model_validate(row) for row in (await session.scalars(query)).all()}
    # Curated target IDs are editing data. Public suggestions use their own visibility-filtered endpoint.
    relations = []
    if not public and products:
        relations = (await session.scalars(select(RelatedProduct).where(
            RelatedProduct.product_id.in_([product.id for product in products])
        ).order_by(RelatedProduct.position, RelatedProduct.related_product_id))).all()
    related = {}
    for row in relations:
        related.setdefault(row.product_id, []).append(row.related_product_id)
    return guides, related


def apply_content(data, product, guides, related):
    data["care_guide"] = guides.get(product.care_guide_id)
    data["size_guide"] = guides.get(product.size_guide_id)
    data["authenticity_guide"] = guides.get(product.authenticity_guide_id)
    data["related_product_ids"] = related.get(product.id, [])
