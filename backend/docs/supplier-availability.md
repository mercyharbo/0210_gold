# Supplier availability and order acceptance

This page describes migration 0014. The [refund workflow](refunds.md) added in 0015 supersedes the original follow-up limitations below. Decline opens a case. A separate authorised request can initiate a full sandbox card refund.

This backend-only change supports immediate full payment for published supplier selections, followed by a merchant decision. It adds no supplier API, deposits, instalments, wallet, refund execution or delivery guarantee. Existing Bachs verification, ownership, CSRF and immutable totals remain authoritative.

## Product availability

Existing product create/replace endpoints accept:

```json
{"availability_mode": "supplier", "supplier_available": true}
```

This fragment extends the existing full product request; it is not a standalone replacement body. `availability_mode` is `owned_stock` by default. `supplier_available` defaults to false. Both omitted fields retain their saved values when replacing a product. Existing products are not automatically converted.

- `owned_stock`: existing product/selected-option pieces are held for payment and consumed only on verified payment. Sizes, colours and weights still share their configured piece stock.
- `supplier`: the merchant explicitly enables or disables sourcing. Active gold options and valid configured rates are still required. Physical `stock` and option `available_stock` may be zero; no artificial supplier quantity is created. Supplier holds do not consume physical pieces. Supplier availability is an operational assertion, not a live supplier inventory feed.
- The catalog `in_stock` filter and recommendations use the sourcing rule. `display_price.available` describes calculable pricing, separately from purchase availability. Disabled supplier selections may retain a visible price.
- Every quote/order line snapshots `availability_mode`; every payment reservation stores its original mode. Order creation rechecks the quote under product locks. Mode changes are blocked while payment holds are live. Disabling supplier sourcing blocks new purchases but does not invalidate a customer's existing valid hold.
- Expired/released reservations still lead late payments to payment review. Availability does not bypass amount/currency/reference/charge verification or make a browser return proof of payment.

An order may mix owned and supplier products. Its single acceptance decision covers the entire order. A product uses one mode at a time; automatic sourcing fallback and independently sourced variants are not implemented.

## Acceptance workflow

Payment and delivery remain separate from `acceptance_status`:

1. New order: payment `awaiting_payment`, acceptance `pending`, delivery `unfulfilled`.
2. Verified full payment: payment `paid`; acceptance remains `pending`.
3. Merchant confirms the complete design, purity, weight and availability, then accepts; or declines if supply cannot be fulfilled. This records a decision, not procurement payment or receipt of goods.
4. Accepted paid orders may follow the existing delivery sequence: `processing` → `shipped` → `delivered`.

Use `GET /v1/admin/orders?status=paid&acceptance_status=pending` for the work queue. The acceptance filter combines with existing search/payment/date/checkout filters before pagination. It also accepts `accepted`, `declined` and legacy `not_required`.

`POST /v1/admin/orders/{identifier}/acceptance` requires `orders.manage_delivery`, an authenticated verified administrator (or super administrator), and the existing cookie CSRF/Origin protection when using cookie authentication:

```json
{"decision": "accepted", "note": "Supplier confirmed the ordered design, purity and weight."}
```

Send `decision=declined` with a private reason when unavailable. The note is required, trimmed and 1–1,000 characters. No caller-supplied payment status, amount, actor, timestamp or supplier cost is accepted.

The response is the existing full `AdminOrderData` success envelope, with `message: "Order acceptance decision recorded."`, `acceptance_status`, `refund_required` and nullable private `acceptance` (decision/note/id/actor_id/created_at). Dates use UTC ISO 8601; monetary snapshots remain NGN. `/docs`, `/redoc` and `/openapi.json` describe the same typed contract and examples.

Under an order lock, the same decision and note replay without creating another record or notification. Different replays return `409 ACCEPTANCE_CONFLICT`. Decisions are final; no partial acceptance or reversal is supported. Unpaid/review orders return `409 ORDER_NOT_PAID`; missing orders return `404 ORDER_NOT_FOUND`. Invalid fields return `422 VALIDATION_ERROR`; authorization/CSRF failures return 401/403. Pending or declined new orders cannot advance delivery (`409 ORDER_NOT_ACCEPTED`). Bulk delivery validates all orders before writing.

Customers and same-browser guests see `acceptance_status` and `refund_required` through existing owned order reads. Only administrators see the private note, actor and decision timestamp. Account holders receive one in-app notification per decision. No new guest email sender or background worker is introduced.

Decline preserves the paid payment record and blocks delivery. `refund_required=true` means customer-resolution work remains; it does not mean money was returned. This change does not refund, request bank details, cancel a charge, create credit or restock an owned item. The flag remains until a separately implemented refund/resolution workflow can record an actual outcome. Staff must follow up through existing business operations; do not represent a declined order as refunded.

## Migration and verification

Migration `0014_supplier_acceptance` follows `0013_gold_pricing`. Existing products/reservations retain `owned_stock`; existing orders get `not_required` so historical delivery is not blocked. Existing prices, snapshots, payment state and quantities are preserved. All new application-created orders explicitly require acceptance. Downgrade refuses supplier configuration or new acceptance records instead of silently discarding them.

Review the target and apply `python -m alembic upgrade head` through the existing backend deployment process before exercising the changed contract. No remote migration or data reset is part of local verification. Do not roll an older application version back over new supplier orders: older code cannot enforce this sourcing/acceptance workflow.

Isolated checks:

```powershell
$env:RUN_COMMERCE_DB_TESTS='0'
$env:RUN_NEON_CATALOG_TESTS='0'
$env:RUN_BACHS_SANDBOX_TESTS='0'
.\.venv\Scripts\python.exe -m pytest -o addopts= --tb=short -q
node tests/check_supplier_migration.mjs
```

Run from `backend/`. The migration smoke check reuses the ignored local PGlite installation under `.pytest_cache/pg-check`; it uses no hosted database. Unit/contract tests and PostgreSQL WASM check logic, schema compatibility, constraints and SQL. They do not establish multi-connection locking, traffic capacity, deployed delivery or actual supplier availability. Opt-in database/provider tests and a controlled sandbox acceptance-to-delivery exercise remain external verification work. Frontend integration and generated TypeScript contracts remain deferred.
