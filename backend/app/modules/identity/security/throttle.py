"""Count validated credential attempts across workers, before contacting Neon."""
from datetime import timedelta
import hmac

from sqlalchemy import case, delete, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError
from app.modules.identity.models.auth_session import AuthLimit

# Independent buckets prevent login attempts from consuming password recovery.
ATTEMPTS = {"login": 10, "signup": 5, "send_verification": 3, "send_reset": 3,
            "verify": 6, "reset": 6}
WINDOW = 600
MESSAGE = "Too many attempts. Please wait before trying again."


class TooManyAttempts(AppError):
    def __init__(self, retry_after: int):
        self.retry_after = retry_after
        super().__init__(code="AUTH_RATE_LIMITED", message=MESSAGE, status_code=429)


async def check_attempt(db: AsyncSession, action: str, email: str):
    secret = get_settings().auth_session_encryption_key
    if not secret:
        raise AppError(code="AUTH_NOT_CONFIGURED", message="Session encryption is not configured.", status_code=503)
    name = f"auth-limit-v1:{action}:{email.strip().casefold()}"
    bucket = hmac.digest(secret.encode(), name.encode(), "sha256").hex()
    expired = AuthLimit.expires_at <= func.now()
    end = func.now() + timedelta(seconds=WINDOW)
    query = insert(AuthLimit).values(bucket=bucket, hits=1, expires_at=end).on_conflict_do_update(
        index_elements=[AuthLimit.bucket],
        set_={"hits": case((expired, 1), else_=AuthLimit.hits + 1),
              "expires_at": case((expired, end), else_=AuthLimit.expires_at)},
        where=or_(expired, AuthLimit.hits < ATTEMPTS[action]),
    ).returning(AuthLimit.hits)
    hits = await db.scalar(query)
    if hits == 1:
        stale = select(AuthLimit.bucket).where(expired).order_by(AuthLimit.expires_at).limit(50).with_for_update(
            skip_locked=True)
        await db.execute(delete(AuthLimit).where(AuthLimit.bucket.in_(stale)).execution_options(synchronize_session=False))
    if hits is None:
        # The conflicting row remains locked until commit. Read its existing deadline without extending it.
        remaining = await db.scalar(select(func.ceil(func.extract(
            "epoch", AuthLimit.expires_at - func.clock_timestamp()))).where(AuthLimit.bucket == bucket))
        await db.commit()
        raise TooManyAttempts(max(1, min(WINDOW, int(remaining))))

    # Provider rejection or a later transaction rollback must not erase the attempt.
    await db.commit()
