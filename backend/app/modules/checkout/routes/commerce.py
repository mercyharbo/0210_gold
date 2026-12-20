"""Server-priced checkout with explicit customer or same-browser guest ownership."""
from typing import Annotated
from uuid import UUID
from fastapi import APIRouter, Depends, Header, Query, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.checkout.docs.commerce_docs import RESPONSES, PAYMENT_START_FAILURE, CANCELLATION_CONFLICT
from app.db.session import get_db_session
from app.modules.checkout.schemas.checkout import CartQuoteBody, CartQuoteData, CheckoutType, GuestSessionData, OrderBody, QuoteBody, QuoteData
from app.modules.orders.schemas.orders import AttemptData, OrderData
from app.schemas.envelope import ApiSuccess
from app.modules.checkout.services.checkout_owner import CheckoutOwner, checkout_owner_dependency, start_guest_session
from app.modules.checkout.services.checkout_verification import verify_owned_payment
from app.modules.orders.services.orders import create_order, read_order, cancel_order
from app.modules.checkout.services.quotes import create_quote, price_cart
from app.modules.payments.services.payment_attempts import initiate
from app.modules.identity.security.cookies import validate_csrf

SECURITY = {"security": [{"BackendSession": []}, {"HTTPBearer": []}, {"CheckoutGuest": []}]}
router = APIRouter(tags=["checkout and orders"], responses={key: value for key, value in RESPONSES.items() if key not in (400, 413)})
RequestKey = Annotated[str, Header(alias="Idempotency-Key", min_length=8, max_length=128,
    pattern=r"^[A-Za-z0-9_.:-]+$", description="Unique opaque request key. Retain across uncertain retries; conflicting input returns 409.")]
Session = Annotated[AsyncSession, Depends(get_db_session)]
Owner = Annotated[CheckoutOwner, Depends(checkout_owner_dependency)]
Mode = Annotated[CheckoutType, Query(description="Explicit owner type. Guests require the same-browser HttpOnly checkout cookie.")]


@router.post("/cart/quote", response_model=ApiSuccess[CartQuoteData], operation_id="priceShoppingCart",
    summary="Price a shopping bag without shipping", description="Public, CSRF-protected JSON calculation. Accepts IDs, piece quantities and options, never amounts. Send variant_id for independent variants, without gold fields. Missing or mismatched selections return 422 VARIANT_REQUIRED or INVALID_VARIANT. For a range, include gold_option_id and decimal weight_grams within the saved maximum; omit weight_grams for exact/legacy options. Different weights remain separate lines but quantities share the carat's stock pool. Invalid range weights return 422 INVALID_WEIGHT; insufficient shared stock returns 409 INSUFFICIENT_STOCK. Returns authoritative NGN lines/subtotal and saved grams. Delivery/total are null. No reservation or saved quote is created.")
async def cart_quote(body: CartQuoteBody, request: Request, session: Session):
    validate_csrf(request)
    data, _ = await price_cart(session, body)
    return ApiSuccess(status=200, data=data, message="Bag prices updated.")


@router.post("/checkout/guest-session", response_model=ApiSuccess[GuestSessionData], operation_id="startGuestCheckout",
    summary="Start or reuse secure same-browser guest checkout", description="No body. CSRF required. Sets a 30-day HttpOnly, SameSite=Lax cookie (Secure in production); only its hash is stored. Response exposes expiry only. No account or email recovery is created. Losing the cookie loses access; contact support. Creation is limited to 60 per minute per network peer.")
async def guest(request: Request, response: Response, session: Session):
    return ApiSuccess(status=200, data=await start_guest_session(session, request, response), message="Guest checkout is ready.")


@router.post("/checkout/quote", response_model=ApiSuccess[QuoteData], operation_id="createCheckoutQuote", openapi_extra=SECURITY,
    summary="Calculate a five-minute checkout quote", description="Verified customer or explicit guest cookie owner. Guest email is required; signed-in email comes from the account. CSRF required. Variant products require variant_id. Each selected ID reserves independently at order creation. Missing or mismatched selections return 422 VARIANT_REQUIRED or INVALID_VARIANT. Range items require a carat-range gold_option_id and decimal weight_grams within its maximum; quantity counts pieces shared across weights. FastAPI calculates all NGN prices and delivery; browser amounts are forbidden. Quote does not reserve stock. Changing shipping, selected weight or items requires a new quote. Invalid weights return 422 INVALID_WEIGHT; insufficient shared stock returns 409 INSUFFICIENT_STOCK.")
async def quote(body: QuoteBody, request: Request, session: Session, owner: Owner):
    return ApiSuccess(status=200, data=await create_quote(session, owner, body), message="Checkout quote is ready. Review the total before paying.")


@router.post("/orders", status_code=201, response_model=ApiSuccess[OrderData], operation_id="createOrder", openapi_extra=SECURITY,
    summary="Create an order and reserve inventory", description="Quote owner only. CSRF and Idempotency-Key required. Recalculates prices and shipping; expired/changed quotes return 409 for renewed review. Reserves shared stock for 30 minutes. Same key recovers the original order, even after quote expiry. No payment is assumed.")
async def order(body: OrderBody, request: Request, session: Session, request_key: RequestKey, owner: Owner):
    return ApiSuccess(status=201, data=await create_order(session, owner, body, request_key), message="Order created. Complete sandbox payment before the reservation expires.")


@router.get("/orders/{identifier}", response_model=ApiSuccess[OrderData], operation_id="getOwnedOrder", openapi_extra=SECURITY,
    summary="Read an owned order and authoritative payment state", description="Owner only; another customer's or guest's identifier returns 404. Guest access requires the original browser cookie and checkout_type=guest. Releases expired unpaid holds on access. Immutable snapshots preserve agreed prices/address. Return URL parameters never establish payment success.")
async def detail(identifier: UUID, request: Request, session: Session, owner: Owner, checkout_type: Mode = "signed_in"):
    return ApiSuccess(status=200, data=await read_order(session, str(identifier), owner), message="Order details loaded.")


@router.post("/orders/{identifier}/cancel", response_model=ApiSuccess[OrderData], operation_id="cancelOwnedOrder", openapi_extra=SECURITY, responses={409: CANCELLATION_CONFLICT},
    summary="Cancel an owned order before payment starts", description="No body. Owner cookie/auth and CSRF required. Rechecks order and payment activity under locks. Cancellation is allowed only before any attempt, or when every initiation definitively failed without a checkout session. Pending, initiating, unknown, successful, session-bearing and review states return 409 without releasing stock. Cancelled/expired orders remain idempotent. Verified late provider payments remain subject to review rather than automatically fulfilled.")
async def cancel(identifier: UUID, request: Request, session: Session, owner: Owner, checkout_type: Mode = "signed_in"):
    return ApiSuccess(status=200, data=await cancel_order(session, str(identifier), owner), message="Order cancellation processed.")


@router.post("/orders/{identifier}/payment-attempts", response_model=ApiSuccess[AttemptData], operation_id="initiateOrderPayment", openapi_extra=SECURITY, responses={503: PAYMENT_START_FAILURE},
    summary="Start or recover a Bachs sandbox checkout", description="No body. Owner, CSRF and Idempotency-Key required. One unresolved attempt per order: if a browser key is lost, an owned unresolved attempt is recovered with its original persisted provider key, never duplicated. Confirmed failed/expired attempts require a new request key. Returns an HTTPS Bachs session URL for the official modal or hosted page. Return URLs must be public HTTPS; localhost is rejected before contacting Bachs. Gross server total includes delivery; fees are merchant-borne. Live credentials remain disabled.")
async def payment(identifier: UUID, request: Request, session: Session, request_key: RequestKey, owner: Owner, checkout_type: Mode = "signed_in"):
    attempt = await initiate(session, str(identifier), owner, request_key)
    message = "Sandbox payment is ready." if attempt.status == "pending" else "Existing payment attempt loaded. Check the order status before retrying."
    return ApiSuccess(status=200, data=attempt, message=message)


@router.post("/orders/{identifier}/payment-verification", response_model=ApiSuccess[OrderData], operation_id="verifyOwnedPayment", openapi_extra=SECURITY,
    summary="Verify an owned payment with Bachs", description="No body or browser status accepted. Owner and CSRF required. Fetches the known sandbox session server-side and checks reference, charge, amount and currency through existing reconciliation. Confirmed payments notify account holders and staff, with optional email including guests. Limited to one check per order per ten seconds. Returns public order data without administrator audit or customer identifiers.")
async def verify(identifier: UUID, request: Request, session: Session, owner: Owner, checkout_type: Mode = "signed_in"):
    return ApiSuccess(status=200, data=await verify_owned_payment(session, str(identifier), owner), message="Payment status checked.")
