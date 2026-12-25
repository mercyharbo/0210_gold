"""Execute the catalogue predicates locally without connecting to a live store."""
from sqlalchemy import create_engine

from app.modules.catalog.models.catalog import Product
from app.modules.catalog.schemas.catalog_filters import AdminProductFilters, ProductFilters
from app.modules.catalog.services.catalog_filters import product_query


def test_search_scope_literal_matching_and_pagination():
    with create_engine("sqlite://").connect() as db:
        db.exec_driver_sql("CREATE TABLE catalog_categories (id TEXT, is_active BOOLEAN)")
        db.exec_driver_sql("INSERT INTO catalog_categories VALUES ('cat', 1)")
        db.exec_driver_sql(
            "CREATE TABLE catalog_products (id TEXT, category_id TEXT, name TEXT, sku TEXT, status TEXT)"
        )
        db.exec_driver_sql("INSERT INTO catalog_products VALUES (?, 'cat', ?, ?, ?)", [
            ("1", "Ring", "0210-RG-0001", "active"),
            ("2", "0210-RG matching name", "0210-RG-0002", "active"),
            ("3", "Legacy ring", None, "active"),
            ("4", "Ring", "0210-RG-0003", "draft"),
        ])

        def matches(filters, public=False, offset=0):
            query = product_query(filters, public=public).with_only_columns(Product.id)
            return db.scalars(query.order_by(Product.id).offset(offset).limit(filters.page_size)).all()

        assert matches(AdminProductFilters(q="0210-rg-0001")) == ["1"]
        assert matches(AdminProductFilters(q="0210-rg", status="active")) == ["1", "2"]
        assert matches(AdminProductFilters(q="0210-rg", page_size=1), offset=1) == ["2"]
        assert matches(AdminProductFilters(q="RING")) == ["1", "3", "4"]
        assert matches(ProductFilters(q="0210-rg"), public=True) == ["2"]
        for term in ("%", "_", chr(92)):
            assert matches(AdminProductFilters(q=term)) == []
