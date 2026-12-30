from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.modules.catalog.schemas.catalog_options import CategoryType, ProductLabel, ProductSize, ProductColor, ProductStatus, ProductPricing
from app.modules.catalog.schemas.gold_options import GoldOptionBody, GoldOptionData
from app.modules.catalog.schemas.variants import VariantBody, VariantData, derive_variants
from app.modules.catalog.schemas.content import GuideData, ProductContent
from app.modules.pricing.schemas.gold import GoldAdjustments, GoldBreakdown, Karat

Money = Annotated[Decimal, Field(ge=0, max_digits=16, decimal_places=2, description="NGN amount, not kobo.")]
Slug = Annotated[str, Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=180)]


class CatalogBody(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ImageInput(CatalogBody):
    media_id: UUID = Field(description="ID of a completed managed upload.")
    alt: str = Field(min_length=1, max_length=300, description="Accessible image description.")


class CategoryBody(CatalogBody):
    name: str = Field(min_length=1, max_length=150)
    slug: Slug
    category_type: CategoryType
    sku_code: str | None = Field(default=None, pattern=r"^[A-Z]{2,4}$",
                                description="Immutable SKU family code, e.g. BR. Categories may share a family counter. Known names infer a code on first save.")
    description: str | None = Field(default=None, max_length=5000)
    is_active: bool = True
    is_featured: bool = False
    sort_order: int = Field(default=0, ge=0)
    featured_sort_order: int = Field(default=0, ge=0)
    images: list[ImageInput] = Field(default_factory=list, max_length=1)

    @model_validator(mode="after")
    def featured(self):
        if self.is_featured and (not self.description or not self.images):
            raise ValueError("Featured categories require a description and image.")
        return self


class ProductFields(CatalogBody, ProductContent, GoldAdjustments):
    name: str = Field(min_length=1, max_length=200)
    slug: Slug
    category_id: UUID
    pricing_type: Literal["fixed", "starting_from", "price_on_request"] = "fixed"
    price: Money | None = None
    availability_mode: Literal["owned_stock", "supplier"] = Field("owned_stock", description="Owned pieces use stock and reservations. Supplier selections are purchasable without deducting owned stock and require order acceptance after verified payment. Omission preserves the mode on replacement.")
    supplier_available: bool = Field(False, description="Explicit merchant availability for supplier mode; not proof of supplier stock. False prevents new supplier purchases. Omission preserves the saved flag on replacement.")
    stock: int = Field(default=0, ge=0, description="Initial physical pieces. Preserve the saved count on edits.")
    status: ProductStatus = "draft"
    description: str = Field(min_length=1, max_length=20000)
    label: ProductLabel | None = None
    details: list[Annotated[str, Field(max_length=500)]] = Field(default_factory=list, max_length=30)
    sizes: list[ProductSize] = Field(default_factory=list)
    colors: list[ProductColor] = Field(default_factory=list)
    gold_karats: list[Karat] = Field(default_factory=list, max_length=24)
    gold_weight_grams: Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=3)] | None = None
    making_charge: Money = Decimal(0)
    note: str | None = Field(default=None, max_length=5000)
    is_gold_karat_priced: bool = False
    uses_gold_options: bool = Field(False, description="Explicit opt-in to gold option/range stock. Legacy products retain their mode until conversion. A previously saved draft can switch to configured pricing with a positive price, explicit shared piece stock and no unexpired holds; old options are retired, not deleted. Active gold records must first be saved as drafts.")
    gold_options: list[GoldOptionBody] = Field(default_factory=list, max_length=100, description="Exact-weight rows or one gram range per carat; do not mix modes. Range rows use weight_grams=1 and max_weight_grams, with shared piece stock across weights/sizes/colors. IDs retain carat/base weight; omitted rows are retired, not deleted. Active holds block conversion, retirement and bound changes. Existing IDs require expected_stock. Stock, selectable karats and price presentation are derived; no markup/making charge applies.")
    images: list[ImageInput] = Field(default_factory=list, max_length=8)

    @model_validator(mode="after")
    def pricing(self):
        if getattr(self, "variants", None) and isinstance(self, ProductBody):
            derive_variants(self)
        if not self.is_gold_karat_priced and (self.show_gold_breakdown or self.retail_addition_fixed
                or self.retail_addition_per_gram or self.retail_addition_percent):
            raise ValueError("Gold retail additions and breakdowns require gold-rate pricing.")
        if self.uses_gold_options:
            if not self.is_gold_karat_priced or not self.gold_options:
                raise ValueError("Gold option pricing requires at least one confirmed carat/weight option.")
            pairs = [(row.karat, row.weight_grams) for row in self.gold_options]
            identifiers = [row.id for row in self.gold_options if row.id]
            if len(set(pairs)) != len(pairs) or len(set(identifiers)) != len(identifiers):
                raise ValueError("Gold combinations and option IDs must be unique.")
            ranges = [row for row in self.gold_options if row.max_weight_grams is not None]
            if ranges and (len(ranges) != len(self.gold_options) or len({row.karat for row in ranges}) != len(ranges)):
                raise ValueError("Use one range per carat, without mixing ranges and exact-weight options.")
            self.gold_karats = sorted({row.karat for row in self.gold_options})
            self.pricing_type = "starting_from" if len(self.gold_options) > 1 or any((row.max_weight_grams or 1) > 1 for row in ranges) else "fixed"
            self.stock = sum(row.stock for row in self.gold_options)
            if self.stock > 2147483647:
                raise ValueError("Combined option stock exceeds the supported stock count.")
            self.gold_weight_grams = None
            self.making_charge = Decimal(0)
        elif self.gold_options:
            raise ValueError("Enable gold option pricing before configuring weight options.")
        if self.pricing_type != "price_on_request":
            if self.is_gold_karat_priced and not self.uses_gold_options and (not self.gold_weight_grams or not self.gold_karats):
                raise ValueError("Gold pricing requires weight and at least one karat.")
            if not self.is_gold_karat_priced and (self.price is None or self.price <= 0):
                raise ValueError("Fixed and starting prices must be above zero.")
        if self.status == "active" and not self.images:
            raise ValueError("Active products require at least one image.")
        for values in (self.sizes, self.colors, self.gold_karats):
            if len(values) != len(set(values)):
                raise ValueError("Selectable options must not contain duplicates.")
        return self


class ProductBody(ProductFields):
    making_charge: Annotated[Decimal, Field(ge=0, le=0, description="Included in the selling rate.")] = Decimal(0)
    retail_addition_fixed: Annotated[Decimal, Field(ge=0, le=0)] = Decimal(0)
    retail_addition_per_gram: Annotated[Decimal, Field(ge=0, le=0)] = Decimal(0)
    retail_addition_percent: Annotated[Decimal, Field(ge=0, le=0)] = Decimal(0)
    variants: list[VariantBody] = Field(default_factory=list, max_length=100,
        description="Full fixed-price selection list. Derives aggregate stock, price, sizes and colours.")
    variant_revision: int = Field(0, ge=0, strict=True, description="Return the last saved revision on variant edits.")
    expected_stock: int | None = Field(None, ge=0, le=2147483647, strict=True,
        description="Last-read physical count. Product edits must preserve stock. Adjust pieces in Inventory.")
    pricing_type: ProductPricing = "fixed"

    @model_validator(mode="after")
    def starting_price(self):
        if self.pricing_type == "starting_from" and not self.variants and (not self.is_gold_karat_priced or (not self.uses_gold_options and len(self.gold_karats) < 2)):
            raise ValueError("Starting from requires gold pricing with at least two selectable karats.")
        return self


class BannerBody(CatalogBody):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=5000)
    route: str = Field(pattern=r"^/([a-zA-Z0-9?][a-zA-Z0-9/?=&_%#.-]*)?$", max_length=300)
    is_active: bool = Field(default=False, description="New banners are inactive until explicitly activated and saved.")
    sort_order: int = Field(default=0, ge=0, le=2147483647, description="Display order, ascending; ties use creation date and ID.")
    images: list[ImageInput] = Field(min_length=1, max_length=1)


class ImageData(BaseModel):
    media_id: str
    url: str
    alt: str
    position: int


class CategoryData(CategoryBody):
    images: list[ImageData]
    id: str
    created_at: datetime
    updated_at: datetime


class PriceData(BaseModel):
    breakdown: GoldBreakdown | None = None
    amount: int | None = Field(description="Whole NGN, rounded half up; null when on request or rates unavailable.")
    currency: Literal["NGN"] = "NGN"
    available: bool
    reason: str | None = None
    karat: Karat | None = None


class ProductData(ProductFields):
    variants: list[VariantData] = Field(default_factory=list)
    variant_revision: int = Field(0, ge=0, description="Zero for products without independent variants.")
    sku: str | None = Field(default=None, description="Server-assigned stable code; null on legacy products awaiting category setup. Never submit in writes.")
    care_guide: GuideData | None = None
    size_guide: GuideData | None = None
    authenticity_guide: GuideData | None = Field(
        default=None, description="Linked authenticity guidance. Public products include only active guidance."
    )
    gold_options: list[GoldOptionData] = Field(default_factory=list)
    images: list[ImageData]
    id: str
    created_at: datetime
    updated_at: datetime
    category: dict[str, str]
    display_price: PriceData


class BannerData(BannerBody):
    images: list[ImageData]
    id: str
    created_at: datetime
    updated_at: datetime


class ProductListItem(ProductData):
    in_stock: bool = Field(description="Product-wide availability after active holds, or the merchant's supplier flag. Independent of price and publication.")


class ProductPage(BaseModel):
    items: list[ProductListItem]
    total: int
    page: int
    page_size: int


class Deleted(BaseModel):
    deleted: bool = True
