from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Literal

from fastapi import Query
from sqlalchemy import case, func, select, tuple_
from sqlalchemy.orm import aliased

from app.core.errors import AppError
from app.modules.pricing.models.gold import GoldRateVersion as Version
from app.modules.pricing.schemas.gold import HistoryMethod, Karat, RateHistoryPage

APPROVALS = ("supplier_markup", "market_markup", "custom")
WAT = timezone(timedelta(hours=1))


class HistoryFilters:
    def __init__(
        self,
        karat: Karat | None = None,
        basis: Literal["supplier", "selling"] | None = None,
        method: HistoryMethod | None = Query(None, description="market includes every structured market approval."),
        actor_id: str | None = Query(None, min_length=1, max_length=255, description="Administrator from the visible actors list."),
        date_from: date | None = Query(None, description="First included calendar date in Lagos."),
        date_to: date | None = Query(None, description="Last included calendar date in Lagos."),
        page: int = Query(1, ge=1, le=2147483647),
        page_size: int = Query(24, ge=1, le=100),
    ):
        if date_from and date_to and date_to < date_from:
            message = "End date must be on or after the start date."
            raise AppError(code="INVALID_HISTORY_DATES", message=message, status_code=422,
                           field_errors={"date_to": [message]})
        self.page, self.page_size = page, page_size
        self.basis, self.method = basis, method
        self.filters = []
        if karat:
            self.filters.append(Version.karat == karat)
        if basis:
            self.filters.append(Version.basis == basis)
        if actor_id:
            self.filters.append(Version.actor_id == actor_id)
        if method == "market":
            self.filters.append(Version.method.in_(APPROVALS))
        elif method:
            self.filters.append(event_method() == method)
        if date_from:
            self.filters.append(Version.recorded_at >= datetime.combine(date_from, time.min, WAT).astimezone(timezone.utc))
        if date_to:
            self.filters.append(Version.recorded_at <= datetime.combine(date_to, time.max, WAT).astimezone(timezone.utc))


def event_method():
    return case((Version.action == "removed", "removed"), else_=func.coalesce(Version.method, "unknown"))


def previous_rate():
    # Include the prior event even when it falls outside the page or current filters.
    prior = aliased(Version)
    return (select(prior.rate).where(
        prior.karat == Version.karat, prior.basis == Version.basis,
        tuple_(prior.recorded_at, prior.id) < tuple_(Version.recorded_at, Version.id),
    ).order_by(prior.recorded_at.desc(), prior.id.desc()).limit(1).correlate(Version).scalar_subquery())


def utc(value):
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def present(row, previous, owner):
    change = row.rate - previous if row.rate is not None and previous is not None else None
    percent = None
    if change is not None:
        percent = (change * 100 / previous).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    method = "removed" if row.action == "removed" else row.method or "unknown"
    cost = row.supplier_cost if owner else None
    return {
        "id": row.id, "basis": row.basis, "karat": row.karat, "action": row.action,
        "rate": row.rate, "previous_rate": previous, "change": change, "change_percent": percent,
        "method": "market" if not owner and method in APPROVALS else method,
        "actor_id": row.actor_id, "actor_name": row.actor_name,
        "observed_at": utc(row.observed_at), "recorded_at": utc(row.recorded_at), "expires_at": utc(row.expires_at),
        "source_label": row.source_label if owner else None,
        "market_reference": row.market_reference if owner else None,
        "supplier_cost": cost, "markup_percent": row.markup_percent if owner else None,
        "gross_spread": row.rate - cost if cost is not None and row.rate is not None else None,
    }


async def read_history(session, params, owner):
    if not owner and (params.basis == "supplier" or params.method in APPROVALS):
        raise AppError(code="FORBIDDEN", status_code=403, message="Only a super admin can review private pricing inputs.")
    scope = [] if owner else [Version.basis == "selling"]
    filters = [*scope, *params.filters]
    counts = select(
        func.count(Version.id),
        func.count(Version.id).filter(Version.basis == "selling"),
        func.count(Version.id).filter(Version.method.in_(APPROVALS)),
    ).where(*filters)
    total, selling, approvals = (await session.execute(counts)).one()
    # One name per administrator, using the latest recorded display name in scope.
    actors = select(Version.actor_id, Version.actor_name, func.row_number().over(
        partition_by=Version.actor_id, order_by=(Version.recorded_at.desc(), Version.id.desc())
    ).label("position")).where(*scope, Version.actor_id.is_not(None)).subquery()
    options = select(actors.c.actor_id, actors.c.actor_name).where(actors.c.position == 1).order_by(
        actors.c.actor_name, actors.c.actor_id)
    query = (select(Version, previous_rate()).where(*filters)
             .order_by(Version.recorded_at.desc(), Version.id.desc())
             .offset((params.page - 1) * params.page_size).limit(params.page_size))
    return RateHistoryPage(
        total=total, page=params.page, page_size=params.page_size,
        summary={"selling": selling, "supplier": total - selling if owner else None, "approvals": approvals},
        actors=[{"id": key, "name": name} for key, name in (await session.execute(options)).all()],
        items=[present(row, prior, owner) for row, prior in (await session.execute(query)).all()],
    )
