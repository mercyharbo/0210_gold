from sqlalchemy import delete, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.identity.models.auth_session import AuthSession
from app.modules.identity.schemas.authentication import EmailBody, ResetBody
from app.integrations import neon_auth


async def request_code(body: EmailBody, purpose: str):
    try:
        await neon_auth.call("email-otp/send-verification-otp", body={"email": body.email, "type": purpose})
    except AppError as exc:
        if purpose == "forget-password" and exc.code == "EMAIL_NOT_VERIFIED":
            return
        if exc.code not in {"INVALID_CODE", "ACCOUNT_EXISTS"}:
            raise


async def subject_for_email(db: AsyncSession, email: str) -> str | None:
    subject = await db.scalar(text('SELECT id FROM neon_auth."user" WHERE lower(email) = lower(:email)'), {"email": email})
    # Neon stores UUIDs; application subject columns deliberately use opaque strings.
    return str(subject) if subject is not None else None


async def reset_password(body: ResetBody, db: AsyncSession, token_hash: str | None) -> bool:
    await neon_auth.call("email-otp/reset-password", body={"email": body.email, "otp": body.code,
                                                         "password": body.password.get_secret_value()})
    failure = AppError(status_code=503, code="SESSION_REVOCATION_UNCONFIRMED",
                       message="Your password may have changed, but we could not confirm sign-out. Contact support.")
    try:
        subject = await subject_for_email(db, body.email)
        if not subject:
            raise failure
        return await revoke_sessions(db, subject, token_hash)
    except SQLAlchemyError as exc:
        raise failure from exc


async def revoke_sessions(db: AsyncSession, subject: str, token_hash: str | None) -> bool:
    current_subject = await db.scalar(select(AuthSession.subject).where(
        AuthSession.token_hash == token_hash)) if token_hash else None
    await db.execute(delete(AuthSession).where(AuthSession.subject == subject))
    await db.commit()
    return current_subject == subject
