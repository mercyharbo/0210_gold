"""Explicit checkout ownership; guest identifiers never act as customer IDs."""
import hashlib
import secrets
from json import JSONDecodeError
from dataclasses import dataclass
from datetime import timedelta

from fastapi import Depends, Request, Response
from sqlalchemy import select, func

from app.modules.identity.security.cookies import SESSION_COOKIE, set_cookie, validate_csrf
from app.modules.identity.security.tokens import bearer, require_subject
from app.modules.orders.models.commerce import GuestCheckoutSession
from app.modules.orders.services.commerce_common import advisory, now, reject
from app.modules.identity.services.identity import current_profile
from app.db.session import get_db_session

GUEST_COOKIE = "0210_checkout_guest"
GUEST_MAX_AGE = 30 * 24 * 60 * 60


@dataclass(frozen=True)
class CheckoutOwner:
    customer_id: str | None
    guest_session_id: str | None
    email: str = ""

    @property
    def id(self):
        return self.customer_id or self.guest_session_id

    @property
    def checkout_type(self):
        return "guest" if self.guest_session_id else "signed_in"


def owner_filter(model, owner):
    if isinstance(owner, str):
        if not owner:
            reject("CHECKOUT_ACCESS_REQUIRED", "Valid checkout access is required.", 401)
        return model.customer_id == owner
    guest = getattr(owner, "guest_session_id", None)
    customer = getattr(owner, "customer_id", getattr(owner, "id", None))
    if bool(guest) == bool(customer):
        reject("CHECKOUT_ACCESS_REQUIRED", "Valid checkout access is required.", 401)
    return model.guest_session_id == guest if guest else model.customer_id == customer


async def guest_session(session, request):
    token = request.cookies.get(GUEST_COOKIE, "")
    if not token or len(token) > 128:
        return None
    return await session.scalar(select(GuestCheckoutSession).where(
        GuestCheckoutSession.token_hash == hashlib.sha256(token.encode()).hexdigest(),
        GuestCheckoutSession.expires_at > now()))


async def start_guest_session(session, request: Request, response: Response):
    validate_csrf(request)
    existing = await guest_session(session, request)
    if existing:
        return {"expires_at": existing.expires_at}
    peer = hashlib.sha256((request.client.host if request.client else "unknown").encode()).hexdigest()
    await advisory(session, f"guest-rate:{peer}")
    count = await session.scalar(select(func.count()).select_from(GuestCheckoutSession).where(
        GuestCheckoutSession.peer_hash == peer, GuestCheckoutSession.created_at > now() - timedelta(minutes=1)))
    if count >= 60:
        reject("CHECKOUT_RATE_LIMITED", "Too many checkout requests. Please wait a minute.", 429)
    token = secrets.token_urlsafe(32)
    record = GuestCheckoutSession(token_hash=hashlib.sha256(token.encode()).hexdigest(),
        peer_hash=peer, expires_at=now() + timedelta(seconds=GUEST_MAX_AGE))
    session.add(record)
    await session.commit()
    set_cookie(response, GUEST_COOKIE, token, GUEST_MAX_AGE)
    return {"expires_at": record.expires_at}


async def checkout_owner(session, request: Request, checkout_type):
    if checkout_type == "guest":
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            validate_csrf(request)
        record = await guest_session(session, request)
        if not record:
            reject("GUEST_ACCESS_EXPIRED", "Guest order access is unavailable in this browser. Contact support for an existing order.", 401)
        return CheckoutOwner(None, record.id)
    subject = await require_subject(request, await bearer(request), request.cookies.get(SESSION_COOKIE))
    profile = await current_profile(subject, session)
    return CheckoutOwner(profile.id, None, profile.email)


async def checkout_owner_dependency(request: Request, session=Depends(get_db_session)):
    checkout_type = request.query_params.get("checkout_type", "signed_in")
    if request.method == "POST" and request.url.path.rstrip('/').endswith(("/checkout/quote", "/orders")):
        try:
            body = await request.json()
        except (JSONDecodeError, UnicodeDecodeError):
            reject("VALIDATION_ERROR", "Send a valid JSON checkout request.", 422)
        if isinstance(body, dict):
            checkout_type = body.get("checkout_type", "signed_in")
    if not isinstance(checkout_type, str) or checkout_type not in {"guest", "signed_in"}:
        reject("INVALID_CHECKOUT_TYPE", "Choose guest or signed-in checkout.", 422, "checkout_type")
    return await checkout_owner(session, request, checkout_type)
