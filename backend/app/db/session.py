from collections.abc import AsyncIterator
from functools import lru_cache

from sqlalchemy.engine import URL
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import Settings, get_settings
from app.core.errors import AppError


@lru_cache
def get_engine() -> AsyncEngine:
    settings = get_settings()
    database_url = settings.sqlalchemy_database_url

    if not database_url:
        raise AppError(
            code="DATABASE_NOT_CONFIGURED",
            message="This service is temporarily unavailable. Please contact support.",
            status_code=503,
        )

    return build_engine(database_url, settings)


def build_engine(database_url: str | URL, settings: Settings) -> AsyncEngine:
    return create_async_engine(
        database_url,
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        pool_timeout=settings.db_pool_timeout_seconds,
        pool_pre_ping=True,
        pool_recycle=300,
        connect_args={"connect_timeout": 10},
    )


@lru_cache
def get_session_factory() -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(
        bind=get_engine(),
        class_=AsyncSession,
        expire_on_commit=False,
    )


async def get_db_session() -> AsyncIterator[AsyncSession]:
    async with get_session_factory()() as session:
        yield session
