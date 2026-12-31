from uuid import UUID
from fastapi import APIRouter, Path, Query, Response
from app.modules.customers.docs.account_docs import Allowed, Granted, Customer, Session, ERRORS, PRIVATE, ADMIN, PageNumber, PageSize
from app.modules.customers.schemas.account import Page
from app.modules.catalog.schemas.catalog import Deleted
from app.schemas.envelope import ApiSuccess
from app.modules.reviews.schemas.reviews import AdminReviewData, BulkModeration, ModerationBody, OwnedReview, PublicReviewPage, ReviewBody, ReviewData, ReviewEligibility, ReviewStatus
from app.modules.reviews.services import reviews
from app.modules.identity.services.identity import ensure_permission
from app.modules.reviews.docs.review_docs import ELIGIBILITY_ERRORS, REVIEW_MESSAGES, PURCHASE_REQUIRED, REVIEW_VALIDATION, REVIEW_NOT_FOUND


def decision_permission(status: str) -> str:
    return "reviews.approve" if status == "approved" else "reviews.reject"

router = APIRouter(tags=["product reviews"], responses=ERRORS)


@router.get("/account/reviews", response_model=ApiSuccess[Page[OwnedReview]], operation_id="listOwnedReviews",
    summary="Read your product reviews", description=PRIVATE +
    "Session cookie or bearer token required. Newest first by creation time, then ID. Includes pending, rejected and "
    "approved reviews without private notes. Product name and slug are current and only included for active products "
    "in active categories. A null product keeps the review available for management. Read-only, private, no-store.")
async def owned_list(session: Session, customer: Customer, response: Response, page: PageNumber = 1, page_size: PageSize = 24):
    response.headers["Cache-Control"] = "private, no-store"
    return ApiSuccess(status=200, data=await reviews.listing(session, page, page_size, customer_id=customer.id),
        message=REVIEW_MESSAGES["listOwnedReviews"])


@router.get("/account/reviews/{product_id}/eligibility", response_model=ApiSuccess[ReviewEligibility],
            operation_id="getProductReviewEligibility", responses=ELIGIBILITY_ERRORS,
            summary="Check whether you can write or edit a product review",
            description=PRIVATE + "Read-only. A backend session or bearer token is required. A guest cookie is insufficient. "
            "Only a currently paid account order for this product qualifies. Otherwise returns 200 with eligible=false "
            "and review=null. Eligible buyers receive their own review if present, including pending or rejected content "
            "without moderation notes. Submission always checks the purchase again.")
async def eligibility(session: Session, customer: Customer, response: Response,
                      product_id: UUID = Path(description="Product UUID, not a slug or review ID.")):
    response.headers["Cache-Control"] = "private, no-store"
    result = await reviews.eligibility(session, customer.id, str(product_id))
    return ApiSuccess(status=200, data=result, message=REVIEW_MESSAGES["getProductReviewEligibility"])


@router.put("/account/reviews/{product_id}", response_model=ApiSuccess[ReviewData], operation_id="writePurchasedProductReview",
    responses={403: PURCHASE_REQUIRED, 422: REVIEW_VALIDATION},
    summary="Create or edit your purchased-product review", description=PRIVATE +
    "Account authentication only; a guest checkout cookie is insufficient. Requires a paid account-owned order containing "
    "this product (403 PURCHASE_REQUIRED otherwise). Path uses product UUID, not review ID or slug. JSON integer rating 1–5 "
    "and trimmed comment 1–2000 characters; do not send customer name or email. Cookie writes require trusted Origin and "
    "X-CSRF-Token, supplied by useApiRequest. One review per customer/product. New or edited content returns to pending "
    "moderation. An identical retry preserves its current moderation state; inspect the returned status.")
async def write(product_id: UUID, body: ReviewBody, session: Session, customer: Customer):
    return ApiSuccess(status=200, data=await reviews.put(session, customer.id, str(product_id), body),
        message=REVIEW_MESSAGES["writePurchasedProductReview"])


@router.delete("/account/reviews/{product_id}", response_model=ApiSuccess[Deleted], operation_id="deleteOwnedProductReview",
    summary="Delete your product review", description=PRIVATE +
    "Account authentication only; no guest writes. Path uses product UUID, not review ID. No body. Idempotent, including "
    "when no owned review exists; cannot remove another customer's review. Cookie writes require trusted Origin and X-CSRF-Token.")
async def remove(product_id: UUID, session: Session, customer: Customer):
    return ApiSuccess(status=200, data=await reviews.remove(session, customer.id, str(product_id)),
        message=REVIEW_MESSAGES["deleteOwnedProductReview"])


@router.get("/catalog/products/{slug}/reviews", response_model=ApiSuccess[PublicReviewPage], operation_id="listApprovedProductReviews",
    summary="Read approved reviews and rating summary", description="Public; no bearer token. Active product/category only. Newest first. Only approved reviews contribute to list/count/average; average_rating is a two-decimal string or null. Exposes given names only, no emails, customer IDs or moderation notes.")
async def public(slug: str, session: Session, page: PageNumber = 1, page_size: PageSize = 24):
    return ApiSuccess(status=200, data=await reviews.public_listing(session, slug, page, page_size),
        message=REVIEW_MESSAGES["listApprovedProductReviews"])


@router.get("/admin/reviews", response_model=ApiSuccess[Page[AdminReviewData]], operation_id="listModerationReviews",
    summary="Search and inspect reviews", description=ADMIN + "Newest first with ID tie-breaker. Optional status, exact rating and literal case-insensitive q over comment, current reviewer name/email or product name; filters combine before counting/pagination. Current customer/product summaries and private notes are administrator-only. Null summaries/thumbnails mean unavailable metadata, not historical snapshots.")
async def admin_list(session: Session, admin: Allowed("reviews.view"), page: PageNumber = 1, page_size: PageSize = 24,
    status: ReviewStatus | None = None, q: str | None = Query(None, max_length=200),
    rating: int | None = Query(None, ge=1, le=5)):
    return ApiSuccess(status=200, data=await reviews.listing(session, page, page_size, status=status, admin=True, q=q, rating=rating),
        message=REVIEW_MESSAGES["listModerationReviews"])


@router.patch("/admin/reviews/{identifier}", response_model=ApiSuccess[AdminReviewData], operation_id="moderateProductReview",
    responses={404: REVIEW_NOT_FOUND},
    summary="Approve or reject a review", description=ADMIN + "Cookie writes require trusted Origin and X-CSRF-Token. Path uses review UUID, not product ID. JSON status approved/rejected and optional private moderation_note, at most 2000 trimmed characters; omitted or null clears the note. Records moderator and notifies the customer without disclosing the note. Identical retry causes no additional notification. Returns current customer/product summaries; 404 REVIEW_NOT_FOUND for missing reviews. No customer comment editing or deletion.")
async def moderate(identifier: UUID, body: ModerationBody, session: Session,
                   admin: Allowed("reviews.approve", "reviews.reject"), granted: Granted):
    ensure_permission(granted, decision_permission(body.status))
    rows = await reviews.moderate(session, [str(identifier)], body, admin.id)
    return ApiSuccess(status=200, data=rows[0], message=REVIEW_MESSAGES["moderateProductReview"])


@router.post("/admin/reviews/bulk-moderate", response_model=ApiSuccess[list[AdminReviewData]], operation_id="bulkModerateProductReviews",
    responses={404: REVIEW_NOT_FOUND},
    summary="Moderate up to 100 reviews atomically", description=ADMIN + "Cookie writes require trusted Origin and X-CSRF-Token. JSON 1–100 unique review UUIDs plus status approved/rejected and optional private note, at most 2000 trimmed characters; omitted/null clears the note. All IDs must exist; otherwise 404 REVIEW_NOT_FOUND and no change. Stable locking order; repeat decisions are harmless. Returns enriched administrator review records. Notes never appear in customer notifications or public responses.")
async def bulk(body: BulkModeration, session: Session,
               admin: Allowed("reviews.approve", "reviews.reject"), granted: Granted):
    ensure_permission(granted, decision_permission(body.status))
    return ApiSuccess(status=200, data=await reviews.moderate(session, [str(value) for value in body.review_ids], body, admin.id),
        message=REVIEW_MESSAGES["bulkModerateProductReviews"])
