# Server-priced checkout and sandbox payments

## Status and setup

The website now connects product selection, bag pricing, checkout, order confirmation and payment status to FastAPI. This is **Bachs sandbox only**, not production payment activation. No migration or remote configuration was applied by this implementation.

Before testing against a database, back it up and review/apply `0008_guest_checkout` through the existing Alembic workflow (`cd backend`, then `.venv\Scripts\python.exe -m alembic upgrade head`). The migration preserves customer orders and adds guest ownership; downgrade refuses to orphan guest records. Test on an isolated database first.

Keep existing Bachs sandbox configuration: `BACHS_API_KEY` must start with `sk_sandbox_`, with `BACHS_ORGANIZATION_ID` and `BACHS_WEBHOOK_SECRET`. Configure `BACHS_SUCCESS_URL` to the frontend `/payment-status` and `BACHS_CANCEL_URL` to `/checkout`; FastAPI appends only the opaque order ID and checkout type. Register the existing `/v1/webhooks/bachs` endpoint with the provider. Never put provider credentials in public environment variables. Live keys are rejected.

Bachs rejects localhost return URLs. Both return URLs must use a publicly accessible HTTPS website. The owner selected `https://zero210-gold.vercel.app`; only the two Bachs callback settings in local `backend/.env` were updated. Restart the backend to load them. No Render/Vercel settings were changed. For localhost testing, prefer the overlay: its completion handler stays on the current frontend. Hosted fallback returns to Vercel, whose cookies cannot access a localhost guest session; full hosted-return testing needs the matching deployed frontend/backend and database migration.

## Single-button checkout and official payment UI

The account read resolves before ownership is chosen. Verified account customers purchase as themselves without an ownership selector. A missing session enables guest checkout; account errors and provider outages do not silently change ownership.

The subtotal loads on entry. Valid delivery and contact changes settle for 500 ms before checkout requests the full server quote. Checkout checks the returned items, quantities, selected variants, weights, delivery address, checkout type and expiry before enabling payment. Switching accounts resets the form. A customer who sees a changed unit price must review and accept it before paying. Saved price comparisons stay out of requests.

The summary shows delivery charges, the recipient and address, and a confirmation notice for supplier items. The payment button shows the full server total in NGN. An expired or rejected quote requires a fresh review. An interrupted order request reuses its original key and returns to order review before payment. A matching existing order retains its agreed total while the reservation remains valid.

The official `https://checkout.bachs.io/bachs.js` script loads only after payment is requested. Its iframe hosts all payment inputs. Initialization occurs once per browser SDK instance, using the validated session origin (including `sandbox-checkout.bachs.io`). Closing preserves the order/session; script/open failure offers that same session on the hosted page rather than creating another. Browser completion only requests backend verification and opens the status page; it cannot mark paid. No new dependency or card form was introduced.

Recovery also stores a SHA-256 checkout-details fingerprint, not the address/contact draft. Changed details or older records without a fingerprint require explicit recovery/review before payment. An unresolved provider attempt is recovered server-side with its original stored provider key even when the browser key is missing. Definitively failed attempts can use a new key after authoritative refresh; unknown outcomes cannot silently create a second attempt. Safe diagnostics include status/code/request ID only, never provider bodies or credentials.

### 2026-12-03 verification

A controlled product-less NGN sandbox session initially returned HTTP 400 `VALIDATION_ERROR`: the success URL used localhost. After correcting only the public return URLs, one five-minute test session was accepted as `open` on `sandbox-checkout.bachs.io`. No customer details were sent, no database order/customer was created or changed, and no card payment or charge was performed. This proves session acceptance, not successful card collection, webhook delivery, production readiness or traffic capacity. Those remain pending.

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
| `POST /orders/{id}/cancel?checkout_type=...` | Cancellation only before payment starts or after definitively failed initiation without any session; current activity is rechecked under locks |

Guest and customer ownership are mutually exclusive database constraints. Guest secrets are random and stored only as hashes. Order IDs and email addresses alone grant no access. Signed-in purchasing retains verified-account checks. Guest sessions do not become accounts or silently fall back after customer authentication fails. Losing the original browser cookie means contacting support; no email recovery is provided.

Guest-session creation is capped at 60/minute per backend network peer using database locking. Proxies may share that peer; verify deployment behavior before larger traffic. This does not establish load capacity or replace infrastructure abuse controls. Expired guest records are retained; no unsafe deletion job was added.

## Prices, recovery and confirmation

- The local bag stores product display snapshots/options and quantities, never authoritative prices. Old valid entries lose cached amounts; invalid entries are rejected with feedback. Money formatting performs no pricing arithmetic. Quantity changes are local until a server quote validates the bag.
- Delivery and payable total remain unavailable until shipping is validated. Any form/bag change invalidates the displayed checkout quote. Order creation reprices under inventory locks; changed prices refresh the quote and require another explicit acceptance through the payment button.
- Session storage holds only opaque quote/order IDs, cart IDs/options and idempotency keys. Storage failure prevents starting payment. Unknown outcomes reuse the original keys; an existing checkout can be resumed with its original details. Do not clear this recovery data to work around an unclear charge.
- Existing stock locks, reservation expiry, verified raw-body webhooks, currency/amount/reference checks and duplicate-charge handling remain authoritative. A redirect never marks an order paid. Status reads poll every five seconds for at most a minute, then offer manual verification.
- Only a server-confirmed `paid` order removes purchased quantities, preserving later additions and unrelated products. A bounded local completed-order ledger prevents repeated removal; browser purchase measurement uses the order ID as `transaction_id`. Clearing browser storage can remove that deduplication history; GA4 reporting is not an accounting ledger.

## Confirmation-only payment status

The return link requires one order UUID and a supported checkout type. Omitted checkout type defaults to signed-in access. Payment results must match the order and checkout type. Missing guest access prompts the customer to reopen the link in the original browser. Signed-in customers can sign in again. Access failures hide cached results.

When there is no known provider session, **Refresh order status** reads the owned order without initiating a payment. A known session supports verification with a ten-second cooldown. An order with no attempts displays **Payment not started**. An uncertain attempt stays pending.

Payment status now shows one compact result, reference and authoritative amount. Confirmed payment uses semantic green, pending/review uses amber, and cancelled/expired/definitively failed initiation uses red. Icons and explicit headings accompany the colors. Copy does not describe implementation internals or imply an uncertain payment failed. Expiry and the permanent retry sidebar are removed; confirmed payments lead to order details and optional shopping.

The status page never starts payment, cancels an order or links back to the bag. It preserves five-second reads for one minute. If an awaiting-payment order has a known Bachs session, one additional verification request is scheduled after 12 seconds, with overlap/duplicate protection and cleanup. After the window, unresolved known sessions can be checked manually; review states emphasize support. Read failures do not remove a known confirmed outcome, and a genuine later payment-review update remains visible.

Unfinished-order cancellation is a separate checkout recovery panel. Only an awaiting-payment order with no payment activity, or exclusively failed initiations without session IDs/URLs, is eligible. The API repeats this check under current order/payment locks and returns documented `PAYMENT_CONFIRMATION_PENDING` conflicts without releasing stock. Unknown, initiating, pending, succeeded, expired-session and review cases cannot be cancelled through that action. Historical cancelled records retain late-payment protection.

These changes were verified using mocked/local checks only. No new provider session, charge, remote data change or browser verification was performed for this confirmation pass.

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

## Saved delivery addresses (F47)

Signed-in checkout reuses the account address GET through the shared SWR hook; the optional enable flag keeps that read disabled for guests. Checkout waits for a fresh read before offering saved details. The selector precedes contact fields and shows the recipient, a street preview and the area. Customers can refresh the list without replacing their current delivery details. Failed reads hide cached choices and leave manual entry available. It does not create, edit or delete saved addresses.

The first successful address read may fill the default once, only while delivery fields are untouched, no delivery draft exists, payment preparation is inactive and no valid checkout recovery record is present. No default means explicit selection. Background refreshes never rewrite checkout fields. Choosing manual preserves current values, and edits that differ from the selected saved address show the manual indicator. Applied fields are marked dirty so later profile refreshes cannot overwrite the recipient/phone; account email is unchanged.

Line 1, optional line 2, labeled postal code and delivery instructions are combined into the existing shipping.address text, with readable separators and normalized whitespace. No new payload fields or address IDs are sent. Full combined text is retained when over 1,000 characters; inline validation blocks payment until the customer shortens it. Locality/state/LGA remain separate. Applying a saved pair does not clear its LGA while options mount; only a real user state change clears it.

Selection uses existing form updates, quote invalidation, 500ms requoting, stale-response rejection, expiry and recovery safeguards. Monetary totals, delivery charges and stock remain exclusively server-owned. No address details or labels enter analytics, and no new analytics events or browser persistence were introduced. Selection is disabled during payment preparation. Visual, deployed and live-database behavior remain pending.

Remaining storefront work stays pending: newsletter/contact delivery, junior-owned reviews/preferences integration and production launch/payment verification. Admin-dashboard work is a separate task.

## Selectable gold weights (2026-12-04)

Option-priced gold lines send `gold_option_id` alongside product ID, quantity and existing size/color/carat selections. For a whole-gram range, they also send an explicit integer `weight_grams`, validated against its saved maximum. Exact/legacy lines omit this request field. Quantity means pieces. FastAPI resolves supplier rates, availability and all amounts; the browser never multiplies weight by rate. Different weights on the same range ID remain distinct bag lines, cart/recovery signatures and purchased-quantity removals, while their quantities share that carat's reservation pool. Saved order lines expose the recorded grams for summaries, receipts and tracking.

Changing supplier rates invalidates an unaccepted quote through existing order-time repricing. Created orders and payment-session totals retain their saved amounts. Legacy quote dictionaries retain their original shape so adding nullable response fields does not change stored quote digests. Explicitly converting a legacy product requires old bag selections to be selected again. Migration `0009_gold_options` was applied to the owner-confirmed development/test database on 4 December after an isolated PostgreSQL schema check; other environments and concurrent payment/stock behavior remain unverified. See `gold-pricing.md` for stock, concurrency and migration limitations.

Range migration `0010_gold_weight_ranges` was also isolated-tested and applied to the confirmed development/test database on 4 December. Existing records retain a null maximum and their exact-weight behavior. No product was converted remotely. Active holds block conversion or range-bound changes. New range setup uses one row per product/carat, weights 1..maximum in 1g steps and a deliberately entered shared piece count. Missing range weights return actionable INVALID_WEIGHT feedback instead of silently guessing 1g during checkout. Existing quote expiry, changed-price acceptance, payment keys and confirmation remain unchanged.
