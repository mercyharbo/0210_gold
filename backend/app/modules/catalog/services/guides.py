from sqlalchemy import func, select

from app.core.errors import AppError
from app.modules.catalog.models.content import ProductGuide
from app.modules.catalog.schemas.content import GuideData


async def list_guides(session, kind, page, page_size):
    query = select(ProductGuide)
    if kind:
        query = query.where(ProductGuide.kind == kind)
    total = await session.scalar(select(func.count()).select_from(query.subquery()))
    rows = (await session.scalars(query.order_by(ProductGuide.title, ProductGuide.id)
                                 .offset((page - 1) * page_size).limit(page_size))).all()
    return {"items": [GuideData.model_validate(row) for row in rows], "total": total,
            "page": page, "page_size": page_size}


async def save_guide(session, body, identifier=None):
    row = None
    if identifier:
        row = await session.scalar(select(ProductGuide).where(ProductGuide.id == identifier).with_for_update())
        if not row:
            raise AppError(code="GUIDE_NOT_FOUND", message="Product guide was not found.", status_code=404)
        if row.kind != body.kind:
            raise AppError(code="GUIDE_KIND_IMMUTABLE", message="A product guide's kind cannot be changed.", status_code=409,
                           field_errors={"kind": ["Create a separate guide for a different kind."]})
    row = row or ProductGuide()
    for key, value in body.model_dump().items():
        setattr(row, key, value)
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return GuideData.model_validate(row)


async def read_guide(session, identifier):
    row = await session.get(ProductGuide, identifier)
    if not row:
        raise AppError(code="GUIDE_NOT_FOUND", message="Product guide was not found.", status_code=404)
    return GuideData.model_validate(row)
