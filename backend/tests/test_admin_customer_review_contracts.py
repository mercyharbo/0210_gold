from app.core.permissions import ALL_PERMISSIONS
from app.modules.identity.services.identity import admin_permissions
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from app.modules.customers.docs.account_examples import ADMIN_REVIEW, CUSTOMER
from app.modules.customers.docs.account_docs import ACCOUNT_MESSAGES
from app.modules.reviews.docs.review_docs import REVIEW_MESSAGES
from app.modules.customers.routes import account_operations
from app.db.session import get_db_session
from app.main import create_app
from app.modules.customers.schemas.customer_directory import CustomerMetrics
from app.modules.customers.schemas.account import CustomerData, Page
from app.modules.reviews.schemas.reviews import AdminReviewData
from app.modules.reviews.services import reviews
from app.modules.identity.services.identity import current_profile


@pytest.fixture
def api(monkeypatch):
    app = create_app()
    profile = SimpleNamespace(id='admin', role='admin')
    async def database():
        yield SimpleNamespace()
    async def identity():
        return profile
    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = identity
    app.dependency_overrides[admin_permissions] = lambda: ALL_PERMISSIONS  # holds every permission
    listing = AsyncMock(return_value={'items': [ADMIN_REVIEW], 'total': 1, 'page': 1, 'page_size': 24})
    moderate = AsyncMock(return_value=[ADMIN_REVIEW])
    monkeypatch.setattr(reviews, 'listing', listing)
    monkeypatch.setattr(reviews, 'moderate', moderate)
    monkeypatch.setattr(account_operations, 'customer_summary', AsyncMock(return_value=CUSTOMER))
    monkeypatch.setattr(account_operations, 'customer_page', AsyncMock(return_value={
        'items': [CUSTOMER], 'total': 1, 'page': 1, 'page_size': 24}))
    monkeypatch.setattr(account_operations, 'customer_metrics', AsyncMock(return_value={
        'total_customers': 128, 'new_customers': 12, 'paying_customers': 68, 'repeat_buyers': 24}))
    with TestClient(app) as client:
        yield client, profile, listing, moderate


def test_admin_review_filters_validation_messages_and_role_boundary(api):
    client, profile, listing, _ = api
    response = client.get('/v1/admin/reviews?status=pending&q=gold&rating=5&page=2&page_size=6')
    assert response.status_code == 200 and response.json()['message'] == REVIEW_MESSAGES['listModerationReviews']
    assert listing.await_args.kwargs == {'status': 'pending', 'admin': True, 'q': 'gold', 'rating': 5}
    assert listing.await_args.args[1:] == (2, 6)
    for query in ['rating=0', 'rating=6', 'rating=1.5', 'status=other', 'page=0', 'page_size=101', f'q={"a" * 201}']:
        assert client.get(f'/v1/admin/reviews?{query}').status_code == 422
    profile.role = 'customer'
    assert client.get('/v1/admin/reviews').status_code == 403
    assert client.get('/v1/admin/customers/opaque').status_code == 403
    client.app.dependency_overrides.pop(current_profile)
    assert client.get('/v1/admin/reviews').status_code == 401


def test_moderation_and_customer_messages_and_cookie_csrf(api):
    client, _, _, moderate = api
    identifier = ADMIN_REVIEW['id']
    for method, path, body, key in [
        ('PATCH', f'/v1/admin/reviews/{identifier}', {'status': 'approved'}, 'moderateProductReview'),
        ('POST', '/v1/admin/reviews/bulk-moderate', {'review_ids': [identifier], 'status': 'approved'}, 'bulkModerateProductReviews'),
    ]:
        response = client.request(method, path, json=body)
        assert response.status_code == 200 and response.json()['message'] == REVIEW_MESSAGES[key]
    assert client.get('/v1/admin/customers/opaque').json()['message'] == ACCOUNT_MESSAGES['getAdminCustomer']
    response = client.get('/v1/admin/customers?q=100%25_')
    assert response.json()['message'] == ACCOUNT_MESSAGES['listAdminCustomers']
    assert response.json()['data']['items'][0]['purchase_total'] == CUSTOMER['purchase_total']
    assert response.json()['data']['items'][0]['purchase_count'] == CUSTOMER['purchase_count']
    assert response.json()['data']['total'] == 1
    assert account_operations.customer_page.await_args.args[1:] == (1, 24, '100%_', 'all', 'joined', 'desc')
    for query in ['buyer=unknown', 'sort=unknown', 'direction=unknown']:
        assert client.get('/v1/admin/customers?' + query).status_code == 422
    assert client.get('/v1/admin/customers?q=' + 'a' * 201).status_code == 422
    assert client.patch(f'/v1/admin/reviews/{identifier}', json={'status': 'pending'}).status_code == 422
    assert client.patch(f'/v1/admin/reviews/{identifier}', json={'status': 'approved', 'moderation_note': 'a' * 2001}).status_code == 422
    client.app.dependency_overrides.pop(current_profile)
    client.cookies.set('fmluxe_session', 'opaque-cookie')
    before = moderate.await_count
    assert client.patch(f'/v1/admin/reviews/{identifier}', json={'status': 'approved'}).status_code == 403
    assert moderate.await_count == before


def test_admin_examples_match_models_and_include_security_and_filters(api):
    client, _, _, _ = api
    schema = client.get('/openapi.json').json()
    for path, method, model in [
        ('/v1/admin/customer-metrics', 'get', CustomerMetrics),
        ('/v1/admin/customers', 'get', Page[CustomerData]),
        ('/v1/admin/customers/{identifier}', 'get', CustomerData),
        ('/v1/admin/reviews', 'get', Page[AdminReviewData]),
        ('/v1/admin/reviews/{identifier}', 'patch', AdminReviewData),
        ('/v1/admin/reviews/bulk-moderate', 'post', list[AdminReviewData]),
    ]:
        operation = schema['paths'][path][method]
        example = operation['responses']['200']['content']['application/json']['example']
        assert example['message']
        TypeAdapter(model).validate_python(example['data'])
        assert operation['security']
    operation = schema['paths']['/v1/admin/reviews']['get']
    assert {'q', 'rating', 'status'} <= {parameter['name'] for parameter in operation['parameters']}
    assert 'customer' not in schema['components']['schemas']['ReviewData']['properties']
    assert 'moderation_note' not in schema['components']['schemas']['PublicReview']['properties']


def test_directory_access_and_metrics_example(api):
    client, profile, _, _ = api
    path = '/v1/admin/customer-metrics'
    schema = client.get('/openapi.json').json()['paths']
    assert client.get(path).json() == schema[path]['get']['responses']['200']['content']['application/json']['example']
    directory = '/v1/admin/customers'
    assert client.get(directory + '?page=0').json() == schema[directory]['get']['responses']['422']['content']['application/json']['example']
    profile.role = 'customer'
    for url in [path, directory]:
        assert client.get(url).status_code == 403
    client.app.dependency_overrides.pop(current_profile)
    assert client.get(path).status_code == 401
