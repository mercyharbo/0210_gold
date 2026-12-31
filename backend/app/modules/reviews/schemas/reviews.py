from datetime import datetime
from typing import Literal
from uuid import UUID
from pydantic import Field, model_validator
from app.modules.customers.schemas.account import Page
from app.modules.checkout.schemas.checkout import StrictBody

ReviewStatus = Literal["pending", "approved", "rejected"]


class ReviewBody(StrictBody):
    rating: int = Field(ge=1, le=5, strict=True)
    comment: str = Field(min_length=1, max_length=2000)


class ReviewData(ReviewBody):
    id: str
    product_id: str
    status: ReviewStatus
    verified_purchase: Literal[True] = True
    created_at: datetime
    updated_at: datetime


class ReviewedPiece(StrictBody):
    name: str = Field(description="Current public product name.")
    slug: str = Field(description="Current product page slug.")


class OwnedReview(ReviewData):
    product: ReviewedPiece | None = Field(description="Null when the product or its category is no longer active.")


class ReviewEligibility(StrictBody):
    account_id: str = Field(description="Authenticated profile ID for matching private responses to the active account.")
    product_id: UUID = Field(description="Requested product UUID.")
    eligible: bool = Field(description="True when this account owns a paid order for this product.")
    review: ReviewData | None = Field(description="Own review in any moderation state, or null if absent or ineligible.")


class PublicReview(ReviewBody):
    id: str
    author_name: str = Field(description="Given name only; never an email address.")
    verified_purchase: Literal[True] = True
    created_at: datetime


class PublicReviewPage(Page[PublicReview]):
    average_rating: str | None = Field(description="Approved ratings only, two decimal places; null when no reviews.")
    rating_count: int


class ReviewCustomer(StrictBody):
    id: str = Field(description="Opaque customer identity ID.")
    name: str = Field(description="Current profile name; may be empty when unavailable.")
    email: str


class ReviewProduct(StrictBody):
    id: str
    name: str
    slug: str
    image_url: str | None = Field(description="Current catalog thumbnail, not a purchase-time snapshot.")
    image_alt: str | None


class AdminReviewData(ReviewData):
    customer_id: str
    moderation_note: str | None
    moderated_by: str | None
    customer: ReviewCustomer | None = Field(None, description="Current customer summary, administrator-only; null if unavailable.")
    product: ReviewProduct | None = Field(None, description="Current product summary, administrator-only; null if unavailable.")


class ModerationBody(StrictBody):
    status: Literal["approved", "rejected"]
    moderation_note: str | None = Field(None, max_length=2000, description="Administrator-only; not sent to the customer.")


class BulkModeration(ModerationBody):
    review_ids: list[UUID] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def unique(self):
        if len(self.review_ids) != len(set(self.review_ids)):
            raise ValueError("Review IDs must be unique.")
        return self
