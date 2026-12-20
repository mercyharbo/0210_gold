from uuid import uuid4

from pydantic import ValidationError
import pytest

from app.main import app
from app.modules.catalog.schemas.catalog import ProductBody
from app.modules.catalog.schemas.variants import VariantData
from app.modules.checkout.schemas.checkout import CartLine, CartQuoteBody
from app.schemas.envelope import ApiFailure


def test_variant_documentation():
    schema = app.openapi()
    for method, path in (("post", "/v1/admin/products"), ("put", "/v1/admin/products/{identifier}")):
        operation = schema["paths"][path][method]
        example = operation["requestBody"]["content"]["application/json"]["examples"]["variants"]["value"]
        product = ProductBody.model_validate(example)
        assert product.stock == 3 and product.price == 120000 and product.pricing_type == "starting_from"
        assert product.sizes == ["s", "m"] and product.colors == ["gold"]
        if method == "put":
            failure = operation["responses"]["409"]["content"]["application/json"]["examples"]["variantRevision"]
            assert ApiFailure.model_validate(failure["value"]).error.code == "VARIANTS_CHANGED"
    models = schema["components"]["schemas"]
    selection = VariantData.model_validate(models["VariantData"]["examples"][0])
    line = CartLine.model_validate(models["CartLine"]["examples"][0])
    assert line.variant_id == selection.id
    with pytest.raises(ValidationError):
        CartQuoteBody(items=[line, line.model_copy(update={"size": selection.size})])


@pytest.mark.parametrize("extra", [
    {"price": "0"}, {"price": "1.25"}, {"stock": -1}, {"stock": True},
    {"size": None}, {"sku": "custom"}, {"image_ids": [str(uuid4())]},
])
def test_invalid_variant(extra):
    row = dict(size="s", stock=1, price=100)
    with pytest.raises(ValidationError):
        ProductBody(name="Test", slug="test", category_id=uuid4(), description="Test", variants=[row | extra])


def test_duplicate_mixed_or_gold_variants():
    row = dict(size="s", stock=1, price=100)
    for changes in ({"variants": [row, row]}, {"variants": [row, dict(row, color="black")]},
                    {"variants": [row], "is_gold_karat_priced": True, "gold_karats": ["18k"], "gold_weight_grams": 2}):
        with pytest.raises(ValidationError):
            ProductBody(name="Test", slug="test", category_id=uuid4(), description="Test", **changes)
