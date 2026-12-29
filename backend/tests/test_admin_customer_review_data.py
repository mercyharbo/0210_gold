from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from sqlalchemy import event

from gold_harness import fixture, PRODUCT
from app.core.errors import AppError
from app.modules.customers.models.account import Review
from app.modules.media.models.media import Media, MediaLink
from app.modules.identity.models.profile import Profile
from app.modules.reviews.schemas.reviews import ModerationBody, ReviewData
from app.modules.reviews.services import reviews
from app.modules.customers.services.account import customer_summary
from app.modules.reviews.services.review_admin import admin_review_data

NOW = datetime(2026, 12, 5, tzinfo=timezone.utc)


@pytest.fixture
def records():
    engine, db, session, product = fixture()
    db.add_all([Profile(id='a', name='Ada Example', first_name='Ada', last_name='Example', email='a@example.com', role='customer'),
        Profile(id='b', name='Tomi Example', first_name=None, last_name=None, email='b@example.com', role='customer'),
        Profile(id='admin', name='Admin', email='admin@example.com', role='admin')])
    db.add_all([Review(id='1', customer_id='a', product_id=PRODUCT, rating=5, comment='Literal 100%_ match', status='pending', created_at=NOW),
        Review(id='2', customer_id='b', product_id=PRODUCT, rating=4, comment='Other comment', status='approved', created_at=NOW)])
    db.commit()
    try:
        yield engine, db, session, product
    finally:
        db.close()
        engine.dispose()


@pytest.mark.asyncio
async def test_filters_precede_pagination_and_literal_search_is_escaped(records):
    _, _, session, _ = records
    result = await reviews.listing(session, 1, 1, admin=True)
    assert result['total'] == 2 and result['items'][0].id == '1'
    result = await reviews.listing(session, 2, 1, admin=True)
    assert result['items'][0].id == '2'
    for query in ['100%_', 'ADA EXAMPLE', 'a@example.com', 'Bracelet']:
        result = await reviews.listing(session, 1, 1, admin=True, status='pending', rating=5, q=query)
        assert result['total'] == 1 and result['items'][0].id == '1'
    assert (await reviews.listing(session, 1, 24, admin=True, q='not-found'))['items'] == []
    assert (await reviews.listing(session, 1, 24, admin=True, status='pending', rating=4))['total'] == 0
    result = await reviews.listing(session, 1, 24, customer_id='a')
    assert len(result['items']) == 1 and isinstance(result['items'][0], ReviewData)
    assert 'customer' not in result['items'][0].model_dump()


@pytest.mark.asyncio
async def test_metadata_is_batched_and_thumbnail_selection_is_stable(records, monkeypatch):
    engine, db, session, product = records
    for identifier, key in [('m1', 'first.webp'), ('m2', 'second.webp')]:
        db.add(Media(id=identifier, owner_id='admin', object_key=key, kind='product', content_type='image/webp', size=10, complete=True))
    db.flush()
    db.add_all([MediaLink(id='z', media_id='m2', product_id=PRODUCT, alt='Second', position=0),
        MediaLink(id='a', media_id='m1', product_id=PRODUCT, alt='First', position=0)])
    db.commit()
    monkeypatch.setattr('app.modules.orders.services.order_images.public_url', lambda key: f'https://images.example.com/{key}')
    queries = []
    def capture(*args):
        queries.append(args[2])
    event.listen(engine, 'before_cursor_execute', capture)
    rows = [db.get(Review, '1'), db.get(Review, '2')]
    queries.clear()
    result = await admin_review_data(session, rows)
    assert len(queries) == 3  # profiles, products, media; independent of review count
    assert result[0].product.image_url.endswith('/first.webp') and result[1].product.image_alt == 'First'
    assert result[0].customer.name == 'Ada Example' and result[1].customer.name == 'Tomi Example'
    assert product.name == 'Bracelet' and rows[0].comment == 'Literal 100%_ match'
    queries.clear()
    assert await admin_review_data(session, []) == [] and not queries
    event.remove(engine, 'before_cursor_execute', capture)


@pytest.mark.asyncio
async def test_missing_metadata_and_unavailable_image_are_nullable(records, monkeypatch):
    _, _, session, _ = records
    row = SimpleNamespace(id='x', product_id='missing', customer_id='missing', rating=3, comment='Example',
        status='pending', moderation_note=None, moderated_by=None, created_at=NOW, updated_at=NOW)
    result = await admin_review_data(session, [row])
    assert result[0].product is None and result[0].customer is None


@pytest.mark.asyncio
async def test_customer_detail_excludes_administrators_and_missing_profiles(records):
    _, _, session, _ = records
    for identifier in ['missing', 'admin']:
        with pytest.raises(AppError) as failure:
            await customer_summary(session, identifier)
        assert failure.value.code == 'CUSTOMER_NOT_FOUND' and failure.value.status_code == 404
    result = await customer_summary(session, 'a')
    assert result.order_count == 0 and result.paid_total == '0.00'


@pytest.mark.asyncio
async def test_moderation_identical_retry_is_safe_and_enriched(records, monkeypatch):
    _, _, session, _ = records
    emit = AsyncMock()
    monkeypatch.setattr(reviews, 'emit', emit)
    body = ModerationBody(status='approved', moderation_note='Private note')
    first = await reviews.moderate(session, ['1'], body, 'admin')
    revision = first[0].updated_at
    second = await reviews.moderate(session, ['1'], body, 'admin')
    emit.assert_awaited_once()
    assert second[0].customer.id == 'a' and second[0].product.id == PRODUCT
    assert second[0].moderation_note == 'Private note' and second[0].updated_at == revision
    with pytest.raises(AppError):
        await reviews.moderate(session, ['1', 'missing'], ModerationBody(status='rejected'), 'admin')
    assert (await session.get(Review, '1')).status == 'approved'


@pytest.mark.asyncio
async def test_summary_uses_exact_backend_paid_totals_only():
    profile = SimpleNamespace(id='opaque', role='customer', name='Example', first_name=None, last_name=None,
        phone=None, email='customer@example.com', created_at=NOW, updated_at=NOW)
    totals = (3, 2, Decimal('123456.78'), 1, Decimal('123.45'))
    session = SimpleNamespace(get=AsyncMock(return_value=profile),
        execute=AsyncMock(return_value=SimpleNamespace(one=lambda: totals)))
    result = await customer_summary(session, 'opaque')
    assert result.order_count == 3 and result.paid_order_count == 2 and result.paid_total == '123456.78'
    assert result.purchase_count == 1 and result.purchase_total == '123.45'
    params = session.execute.await_args.args[0].compile().params.values()
    assert 'opaque' in params and 'paid' in params
