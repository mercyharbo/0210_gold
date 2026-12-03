# Server-priced checkout and sandbox payments

## Status and setup

The website now connects product selection, bag pricing, checkout, order confirmation and payment status to FastAPI. This is **Bachs sandbox only**, not production payment activation. No migration or remote configuration was applied by this implementation.

Before testing against a database, back it up and review/apply `0008_guest_checkout` through the existing Alembic workflow (`cd backend`, then `.venv\Scripts\python.exe -m alembic upgrade head`). The migration preserves customer orders and adds guest ownership; downgrade refuses to orphan guest records. Test on an isolated database first.

Keep existing Bachs sandbox configuration: `BACHS_API_KEY` must start with `sk_sandbox_`, with `BACHS_ORGANIZATION_ID` and `BACHS_WEBHOOK_SECRET`. Configure `BACHS_SUCCESS_URL` to the frontend `/payment-status` and `BACHS_CANCEL_URL` to `/checkout`; FastAPI appends only the opaque order ID and checkout type. Register the existing `/v1/webhooks/bachs` endpoint with the provider. Never put provider credentials in public environment variables. Live keys are rejected.

Store settings determine the delivery fee/free-shipping threshold. Confirm these with the owner before public purchasing; there is no courier booking or new destination-coverage service in this batch.

## Requests and ownership

Browser requests use `/api/**`, automatically forwarded to `/v1/**`. The shared mutation hook obtains CSRF; owners must never add custom auth headers or submit prices.

| Request | Purpose |
| --- | --- |
| `POST /cart/quote` | Public CSRF-protected IDs/options/quantities; server lines/subtotal, null delivery/total; no reservation |
| `POST /checkout/guest-session` | Reuse or establish 30-day HttpOnly host-only guest cookie; response contains expiry only |
| `POST /checkout/quote` | Explicit `checkout_type`, items, shipping, guest email; five-minute server quote |
| `POST /orders` | `quote_id`, `checkout_type`, stable `Idempotency-Key`; recalculate, compare snapshot and reserve for 30 minutes |
| `GET /orders/{id}?checkout_type=...` | Owner-only authoritative order status and immutable amounts |
| `POST /orders/{id}/payment-attempts?checkout_type=...` | Stable payment idempotency key; HTTPS hosted sandbox payment |
| `POST /orders/{id}/payment-verification?checkout_type=...` | Backend provider reconciliation, at most once per ten seconds per order |
| `POST /orders/{id}/cancel?checkout_type=...` | Unpaid cancellation and reservation release |

Guest and customer ownership are mutually exclusive database constraints. Guest secrets are random and stored only as hashes. Order IDs and email addresses alone grant no access. Signed-in purchasing retains verified-account checks. Guest sessions do not become accounts or silently fall back after customer authentication fails. Losing the original browser cookie means contacting support; no email recovery is provided.

Guest-session creation is capped at 60/minute per backend network peer using database locking. Proxies may share that peer; verify deployment behavior before larger traffic. This does not establish load capacity or replace infrastructure abuse controls. Expired guest records are retained; no unsafe deletion job was added.

## Prices, recovery and confirmation

- The local bag stores product display snapshots/options and quantities, never authoritative prices. Old valid entries lose cached amounts; invalid entries are rejected with feedback. Money formatting performs no pricing arithmetic. Quantity changes are local until a server quote validates the bag.
- Delivery and payable total remain unavailable until shipping is validated. Any form/bag change invalidates the displayed checkout quote. Order creation reprices under inventory locks; changed/expired quotes require another explicit review.
- Session storage holds only opaque quote/order IDs, cart IDs/options and idempotency keys. Storage failure prevents starting payment. Unknown outcomes reuse the original keys; an existing checkout can be resumed with its original details. Do not clear this recovery data to work around an unclear charge.
- Existing stock locks, reservation expiry, verified raw-body webhooks, currency/amount/reference checks and duplicate-charge handling remain authoritative. A redirect never marks an order paid. Status reads poll every five seconds for at most a minute, then offer manual verification.
- Only a server-confirmed `paid` order removes purchased quantities, preserving later additions and unrelated products. A bounded local completed-order ledger prevents repeated removal; browser purchase measurement uses the order ID as `transaction_id`. Clearing browser storage can remove that deduplication history; GA4 reporting is not an accounting ledger.

## Analytics and privacy

Consent and the disabled-by-default GA4 switch remain required. Checkout events include `checkout_type: guest | signed_in`; `purchase` requires backend `paid`. Monetary event totals are explicit server amounts; item prices are server unit prices. Quantity-delta events omit a derived monetary value. No shipping/contact information, raw query strings, cookies or payment keys enter analytics. No pre-consent activity is replayed.

## Manual sandbox checklist (pending)

1. Apply the migration to an isolated database and configure sandbox callbacks/webhooks.
2. Test guest and verified-account orders with real catalog IDs. Inspect requests: IDs/options/quantities only, never browser totals.
3. Change rates/stock/shipping between quote and order; expect a fresh review or readable conflict, without losing inputs.
4. Interrupt order creation and payment initiation; retry the same keys and confirm one order/attempt. Test another browser/account cannot read, cancel or verify the order.
5. Deliver duplicate, wrong-amount/currency/reference and late sandbox webhooks; verify reservation consumption/release and review behavior. Test simultaneous last-stock orders on an isolated PostgreSQL database.
6. Confirm provider return alone remains pending, verified payment removes only purchased quantities once, and the original guest browser can reopen its order. Clear its cookie and confirm access is denied.
7. Verify consent rejection sends nothing; accepted events contain server NGN amounts, opaque IDs and checkout type only. Check mobile layout, keyboard access and server-field focus.

No real transaction, browser test, load test, production activation or isolated-database concurrency result is claimed by the automated mocked checks.
