# FM LUXE project baseline

## B04 transactional notifications — 2026-12-20

B01 through B04 are implemented locally. Two of the six [backend milestones](../backend/docs/architecture.md#backend-milestone-tracker) remain open. B05 covers performance and operations. B06 covers launch verification.

[Order notifications](../backend/docs/order-email.md) require migration `0021_order_email`. Emails for guests, account holders and operations default off. Live use requires a verified sender, authorized mailbox, sending credentials, scheduler and delivery checks. No account was provisioned or email sent.

## B02 gold market rates — 2026-12-20

B01, B02 and B03 are implemented locally. Three of the six [backend milestones](../backend/docs/architecture.md#backend-milestone-tracker) remain open. B04 covers transactional notifications, B05 covers performance and operations, and B06 covers launch verification.

[Gold market review](../backend/docs/gold-market.md) requires migration `0020_gold_market`. Scheduled reference intake and owner approval default off. Before enabling, confirm the sources and limits, install the schedule, include required FX attribution and verify the workflow in the intended environment. Existing manual rates remain unchanged.

## B01 product variants — 2026-12-20

B01 and B03 are implemented locally. Four of the six [backend milestones](../backend/docs/architecture.md#backend-milestone-tracker) remain open (B02, B04, B05 and B06).

[Product variants](../backend/docs/variants.md) require migration `0019_variants`. Fixed-price products can opt into independent size and colour stock, SKUs, gallery selections and pricing. Website integration, live migrations and provider verification remain deferred. No existing products were converted.

## B03 security and abuse prevention — 2026-12-20

The [six-milestone backend tracker](../backend/docs/architecture.md#backend-milestone-tracker) supersedes earlier task counts. B03 is implemented locally. Five milestones remain open (B01, B02, B04, B05 and B06).

[Security setup](../backend/docs/security.md) requires migration `0018_auth_limits` and the updated backend dependencies. Local checks cover account throttling, API limits, session revocation, access control, image validation and logging. Deployed proxy budgets, provider and storage behaviour and production migration remain B05/B06 checks.

## Backend reliability — 2026-12-20

[Local PostgreSQL checks](../backend/docs/reliability.md) now cover concurrent checkouts, offline competition, balance collection races, duplicate signed events, rollback and retry, and connection exhaustion. The API defaults to a five-connection pool per worker with zero overflow and a five-second wait. The isolated suite passed 408 tests with three live checks skipped. Production capacity, deployment and real provider delivery remain unverified.

## External sales and inventory — 2026-12-20

Migration `0017_external_sales` adds [offline and social sales](../backend/docs/inventory.md), deposit balances, stock movements and channel collections. Record each owned selection once when the first funds arrive. Balance payments leave inventory unchanged. Staff receipts are independent of Bachs website payments. Supplier products are excluded from low-stock counts. Website integration, live migration and simultaneous multi-connection testing remain pending.

## Supplier procurement and inspection — backend checkpoint

Migration `0016_procurement` adds [staff procurement records](../backend/docs/procurement.md) for accepted supplier and mixed orders. Each shipment requires inspection of every supplier piece against the purchase snapshot and a packaging record before dispatch. A failed check holds the order until a complete reinspection passes. Staff record payments made externally. The backend sends no supplier payments. Existing accepted supplier orders awaiting dispatch start pending.

The isolated backend suite, PostgreSQL WASM migration check and backend package build passed. Remote migration, deployment and real concurrency remain unverified. Website integration stays deferred.

## Declined order refunds — backend checkpoint

Migration `0015_order_refunds` adds [full sandbox card refunds and reconciliation](../backend/docs/refunds.md). Declines open a case. Existing administrators need an explicit refund grant. NGN bank transfers stay open for independent repayment verification. The original payment remains recorded and delivery stays blocked. No website integration, production activation or manual completion is included.

Local evidence covers mocked provider responses, isolated API tests and PostgreSQL WASM migration checks. The configured Bachs account, remote migration, real concurrency and deployment remain unverified.

## Supplier availability and acceptance checkpoint — local implementation

Backend-only migration `0014_supplier_acceptance` adds explicit owned-stock versus supplier sourcing, merchant-controlled supplier availability, sourcing snapshots on reservations/order lines, and audited whole-order acceptance after verified full payment. Supplier purchases do not invent or consume physical stock. New orders require acceptance before delivery; pre-migration orders retain their prior delivery workflow. Admins can filter the paid acceptance queue. Private supplier notes stay out of owned order reads and customer notifications.

Declining an order preserves the paid payment record, blocks delivery and flags refund follow-up; refund execution, replacements/credit, procurement/receipt tracking, supplier APIs and guest email delivery remain separate pending work. No frontend code or generated contracts were changed. Existing frontend handoff documents are drafts; website integration remains paused until backend work is complete.

Verification: 322 isolated tests passed, 51 opt-in database/provider tests skipped, plus 22 focused follow-up tests after separating supplier holds from physical availability. The backend wheel built successfully. PostgreSQL WASM migration/SQL checks preserve historical records and enforce sourcing/decision constraints. Remote migration, actual Bachs/supplier operations, real multi-connection concurrency and deployed behavior remain unverified. See [the backend contract](../backend/docs/supplier-availability.md) and the development journal for evidence and limits. Earlier checkpoints below are historical.


## Gold pricing checkpoint — local implementation

Migration `0013_gold_pricing` adds explicit 1k..24k configuration (only existing 18k/22k/24k enabled initially), audited manual rates with private supplier versus approved selling basis, stale-edit revisions, decimal range selections, zero-default product retail additions and opt-in customer breakdowns. Private source labels and supplier values are excluded from public breakdowns. Catalog SQL filters, price previews and checkout share the calculation; existing order snapshots remain immutable. A private hypothetical cost estimator can compare target contributions without saving prices or charging money.

No actual business markup, automatic feed, FX service, remote migration or production payment activation is configured. The owner requested the selling-rate privacy recommendation; actual supplier/fulfilment costs and margin remain unconfirmed. Frontend code/types remain unchanged; [the assignable pricing handoff](junior-gold-pricing-integration.md) specifies API contracts, exact decimal/permission handling, affected files and acceptance checks. Source implementation and isolated evidence do not establish production capacity.

## 2026-12-07 admin Customers and Reviews integration

Customers, customer details/order history and Reviews moderation now use live API reads, and single-review approve/reject saves are connected; the preview fixtures were removed. Bulk moderation remains unconnected. Isolated automated checks and the production build passed; real-backend, browser and visual checks remain pending (see the journal).

## Backend catalog checkpoint — local implementation

The approved domain refactor is followed by additive migration `0012_catalog_content_skus`: stable category-family product codes, structured product content, reusable care/sizing guides and a visibility-filtered suggestions API. Existing gold pricing/stock modes and verified payment rules remain unchanged. New quote/order lines include an optional saved product code; historical snapshots are preserved. Independently stocked variants, supplier-backed availability, new pricing rules, acceptance/procurement and refunds remain pending.

Local evidence: 282 isolated backend tests passed, 51 opt-in database/provider tests skipped; actual Alembic SQL passed a local PostgreSQL WASM preservation/backfill/constraint check with 10,005 unique assigned codes. Backend wheel build passed. No remote migration, data reset, deployment or frontend integration occurred. Multi-connection PostgreSQL concurrency and production capacity remain unverified. The assignable frontend work is in [the catalog handoff](junior-catalog-content-integration.md), with migration prerequisites, API contracts, exact owning files and acceptance checks. Earlier matrix rows below are historical.

## 2026-12-05 admin Customers and Reviews preparation

Customers directory/details and Reviews moderation presentation are now **UI previews only**, using explicitly labelled synthetic fixtures. Search, filters, pagination and dialogs work locally; moderation saves remain disabled. Existing admin noindex/analytics exclusions are preserved. No real customer/review read or write integration is claimed.

The existing customer API supplies the required account purchase summaries; detail reads now exclude non-customer profiles and documented success messages were added. Admin reviews now support literal search/exact rating, batched current reviewer/product/image summaries and consistent enriched moderation responses. Public/customer review contracts, private-note boundaries and verified-purchase checks are preserved. No new endpoint or migration. Reference attribution and sequential junior integration instructions are in [the admin handoff](junior-admin-customers-reviews.md). The customer directory still performs per-customer summary queries; this remains a bounded pagination/query-cost observation, not a verified production issue or a refactor in this batch.

Isolated automated checks and the local production build passed; see the journal. Visual fidelity, real keyboard behavior, live PostgreSQL concurrency/query plans and deployed behavior remain unverified. Older entries below describe their own dated state.

## 2026-12-04 admin orders update

The active administrator Orders list reads real paginated order data and supports server-side search, payment/delivery/checkout filters, Lagos creation-date ranges and numeric total sorting. Its filter sheet uses Calendar popovers and md selects, with UI state isolated from SWR. Row actions now open full single-order details or copy the reference; overview references also open details. Paid-only sequential preparation/dispatch/delivery and contextual known-session payment checks use existing endpoints and verified financial effects. Bulk fulfilment, refunds, administrator cancellation, tracking correction, courier automation and shipping emails remain pending. Reference, contracts and live/visual gaps are recorded in [admin orders](admin-orders.md) and the journal. Existing expiry normalization and payment/inventory safeguards are preserved.

Ordinary mounted client reads now silently request five-minute refreshes, including online hidden tabs, with focus refresh disabled centrally. CSRF and bounded payment-confirmation polling retain their explicit exceptions. See [refresh policy](refresh-policy.md). Mocked/source checks passed; real browser timing and visual behavior remain unverified. The production build attempt failed fetching existing Google Fonts.

## 2026-12-03 admin overview update

The active overview now reads administrator-only server aggregates for verified sandbox receipts, paid orders, order creation, daily payment trends, saved-product sales and current operational attention. The approved Dribbble reference, calculation definitions, read-only behavior and limits are documented in [admin overview](admin-overview.md). Other unavailable admin routes remain pending. Automated isolated checks are recorded in the journal; production delivery, visual fidelity and PostgreSQL query-plan/concurrency checks remain unverified. Older matrix rows below are historical.

## 2026-12-03 tracking and review handoff update

Order tracking now consumes the existing securely owned account/guest order read and recorded fulfilment updates; it is not a live courier integration. Product review list/form presentation is attached to the active product page but deliberately has no review requests or enabled submission. Backend review messages/examples and purchase-rule checks are prepared for the junior's product/profile integration in [the reviews handoff](junior-reviews-integration.md). Live deployment, visual behavior and database concurrency remain unverified; see the journal for focused mocked checks.

## 2026-12-03 account orders and preferences update

My orders now reads the account-owned paginated history and refreshes selected details independently through the existing owned-order endpoint. It displays saved NGN amounts and delivery updates with no payment/cancellation mutation controls or account analytics. Preferences retain selected IDs plus the public full category list; backend writes require an explicit replacement list, reads expose active memberships only, and the frontend handoff is in [junior preferences integration](junior-preferences-integration.md). The preferences form remains unconnected. Automated mocked checks and local source verification are recorded in the journal; visual, deployed and live database concurrency behavior remain unverified. Historical matrix rows below are not a current integration status.

## 2026-12-02 checkout implementation update

Server-priced cart, guest/customer checkout and Bachs sandbox return/status screens are now integrated. C01 has an implemented sandbox path; it is not production-ready evidence. Guest ownership, migration, recovery, consent-aware checkout events and limitations are documented in [checkout integration](checkout-integration.md). Earlier matrix rows below are historical. Live payments remain disabled; isolated PostgreSQL concurrency, actual sandbox webhook delivery, deployment configuration and visual verification remain pending. No migration, production transaction or deployment was performed.

Recorded 1 December 2026 (Africa/Lagos), against HEAD `702dc71` and the current working tree. Existing uncommitted profile/UI edits were inspected as local work, preserved, and are not evidence of a production release.

## Implementation update — storefront SEO and analytics

The matrix and finding register below preserve the original audit snapshot. A subsequent approved implementation on 1 December added these local source changes; none is evidence of deployment or Google reporting:

- S01/S02: consolidated URL validation, explicit production indexing opt-in, no canonical emission before launch, private-page metadata and HTTP noindex safeguards. An existing SITE_URL alone cannot enable indexing or publish canonicals.
- S03/S05: prelaunch sitemap remains empty; launch sitemap includes FAQ and active products; catalog query variants have an explicit noindex/base-canonical policy; touched page titles use the root branding template once.
- S04/A01: removed unsupported UK targeting and root browser-zoom restrictions. Browser accessibility verification remains pending.
- M01: consent-gated GA4 configuration and real catalog/cart event calls now exist. Missing/disabled configuration loads no Google script. Consent UI, persisted choice, withdrawal, payload sanitization and view deduplication are implemented; GA4 stream configuration and live measurement remain pending.
- C01/C02/C03 and other workflow/operations gaps remain unresolved. No checkout/purchase/refund tracking, backend change, production payment or deployment was added.

See `docs/storefront-seo-analytics.md` and the journal for setup, event meanings, executed checks and limitations.

## Objectives and boundaries

Build a dependable storefront for FM LUXE's own gold jewellery, with accurate prices, reliable stock/payment handling and manageable customer operations. Other fashion products may follow only when requested. Personal shopping, sourcing and food services are outside scope.

This delivery audits and documents; it does not change application behavior, endpoints, schemas, environments, payments or deployment. Future guest checkout is approved planning direction. Pre-orders, refunds and identity administration require separate scope. No historical revenue, profitability, conversion or growth claim has been independently verified.

Evidence labels: **Static** = inspected source; **Automated** = executed isolated checks; **Historical** = earlier report, not reverified; **Live** = observed remote behavior; **Pending** = not exercised; **Inaccessible** = a check could not reach its target, not proof of failure. No production end-to-end behavior was verified in this audit.

## Implementation matrix

| Area | Current source behavior | Verification / remaining boundary |
| --- | --- | --- |
| Catalog and discovery | Home, shop, New Arrivals and product reads use FastAPI catalog contracts; server initial reads support public content. | Static; current deployed results and performance pending. |
| Catalog administration | Categories/products list and write forms use backend endpoints; presigned media upload/completion exists. | Static; production bucket CORS, uploads and failures not exercised. |
| Identity | FastAPI wraps Neon Auth; cookie sessions, origin/CSRF checks and backend roles are implemented. | Static plus isolated proxy checks; deployed Google/email/reset flows pending. |
| Profile and wishlist | Profile GET/PATCH and wishlist reads/mutations have frontend consumers. | Static; full account behavior not live-verified. |
| Other account sections | Preferences have partial reads; address/order/review presentation exists with incomplete website integration. | Static local work; UI existence is not a connected workflow. |
| Cart and checkout | Local cart controls and checkout UI exist; payment action is disabled. | Static; customers cannot complete the intended new website purchase flow yet. |
| Checkout backend | Quotes, orders, reservation expiry, idempotency and payment attempts exist; verified identity is required. | Static; guest checkout is not implemented. Real/concurrent database verification pending. |
| Payments | Bachs adapter explicitly accepts sandbox credentials/environment; raw-body signature verification and reconciliation exist. | Static; no real charge, webhook delivery or live activation tested here. |
| Inventory | Row locks, unexpired reservation accounting, release and consume guards exist. | Static; concurrent production behavior not established. |
| Customer/admin operations | Backend addresses, reviews, notifications, customer reads and fulfilment APIs exist. Several admin routes show unavailable messages. | Static; backend availability does not imply connected website controls. |
| Newsletter | Visible subscription controls are disabled. | Static; no subscription delivery/consent workflow established. |
| Legacy workflows | Supabase/Paystack order success and tracking code remains; Neon routing gates these pages to temporary account UI and blocks legacy writes. | Static; not evidence of an active production payment vulnerability. Removal needs scoped integration work. |
| SEO | Public metadata, product Offer structured data, robots and sitemap exist. Domain and indexing controls need review below. | Static; indexing, Search Console and production metadata pending. |
| Analytics | No GA4/GTM/dataLayer implementation found in searched application/backend sources. | Static absence in searched paths; external injected tags and Google account configuration unverified. |
| Accessibility/operations | Shared shadcn controls and reduced-motion treatment exist; root viewport restricts zoom. | Static; no browser/accessibility audit, backup restore or incident drill performed. |

## Prioritized findings

Severity reflects potential business impact, not a claim of exploitation or measured lost revenue. No Critical production incident was established by this audit.

| ID / priority | Evidence and verification | Business impact | Recommended next remedy (not applied) |
| --- | --- | --- | --- |
| C01 / High | `components/cart/order-summary.tsx` and checkout UI keep payment unavailable; `backend/app/api/routes/commerce.py` has account-only commerce contracts. Static. | Purchase intent cannot complete through the intended website flow. | Plan checkout integration as a small contract-first batch, explicitly designing secure guest order access before implementation. |
| C02 / High | `backend/app/services/bachs_provider.py` enforces sandbox mode; webhook/inventory services exist. Static, live confirmation pending. | Production payment readiness and operational recovery remain unproven. | Verify merchant requirements, credentials, webhook delivery, reconciliation and stock outcomes in a separately authorized sandbox checkpoint; scope live activation separately. |
| C03 / High, conditional cutover risk | `app/(index)/order-success/page.tsx`, `app/(index)/track-order/actions.ts` retain legacy providers; `lib/auth/neon-proxy.ts` currently gates them. Static. | Removing gates without replacing these paths could expose incompatible payment/order behavior. | Replace legacy confirmation/tracking only with verified backend ownership/payment paths, then remove unused provider code. Keep gates until ready. |
| S01 / High | `app/layout.tsx`, `app/robots.ts`, `app/sitemap.ts` fall back to an unconfirmed site URL when `SITE_URL` is absent. Static; production env unknown. | Incorrect canonical/sitemap hosts could split indexing signals. | Confirm final domain and inspect rendered production metadata before changing URL policy. |
| A01 / High | Root viewport in `app/layout.tsx` sets `maximumScale: 1` and `userScalable: false`. Static. | Restricts browser zoom needed by some customers. | Remove zoom restrictions in an approved accessibility fix and verify browser behavior. |
| S02 / High | Root indexing is enabled; account/auth pages lack a deliberate page-specific noindex policy in inspected files. Static; access boundaries remain separate. | Private/task pages may be treated inconsistently by crawlers. | Add explicit private/auth indexing policy without weakening authorization; verify output. |
| M01 / Medium | No application analytics instrumentation found in inspected paths. Static; external tags unknown. | No defensible funnel baseline or attribution can be produced from this audit. | Approve consent and event contracts, then instrument verified commerce behavior gradually. |
| O01 / Medium | Unintegrated account/admin sections and disabled newsletter controls remain. Static. | Customer expectations and operator workload may not match available functions. | Connect one existing backend workflow at a time; retain clear unavailable states. |
| S03 / Medium | Neon sitemap branch in `app/sitemap.ts` omits FAQ; catalog query pages lack an explicit search/facet indexing policy. Static. | Discovery/index coverage may be inconsistent. | Confirm intended indexable pages, pagination and search/facet rules, then adjust sitemap/metadata together. |
| S04 / Medium | Root store structured data includes NG and GB service areas; current delivery logic is Nigerian. Static; business coverage unknown. | Search metadata could imply unsupported delivery coverage. | Confirm actual delivery geography before changing visible copy or schema. |
| O02 / Medium, verification gap | Production storage CORS, backups/restore, monitoring, provider limits and application abuse controls were not remotely validated. | Upload failures or operational recovery limitations may affect trading. | Document and verify free-tier configuration, alerting and recovery with read-only checks first. |
| S05 / Low | Product title supplies branding while root metadata also has a branding template. Static candidate. | Potential repeated title text. | Inspect generated title before making a narrowly scoped correction. |
| U01 / Low, capacity limitation | Product-card saved-state lookup uses a bounded wishlist read. Static; affected users unknown. | Larger wishlists may not display complete saved state. | Revisit a simple backend membership contract if actual usage requires it; do not add speculative client complexity. |
| F01 / Future opportunity | No approved pre-order/refund workflow or measured merchandising experiments. | Could support later growth, but adds operational complexity. | Define policy and separate scope first; do not infer demand or financial returns. |

## Recommended staged roadmap

1. **Next small batch: safety and SEO foundations.** Confirm canonical domain and intended indexing, then separately approve removing zoom restrictions and correcting relevant metadata. Validate only changed behavior; this audit applies no fixes.
2. **Commerce planning checkpoint.** Design guest ownership/access, existing authenticated checkout integration, inventory/reservation errors and backend-confirmed payment return states. Agree delivery coverage/fees and policies before coding.
3. **Sandbox commerce verification.** Exercise payment confirmation, retries, reconciliation and reservation transitions with authorized disposable fixtures; no real charges or production activation by default.
4. **Gradual website integration.** Connect checkout and remaining customer/admin workflows individually. Remove the replaced legacy paths in the same scoped cutover, preserving historical SQL and records.
5. **Measurement and operating readiness.** Implement consent-aware analytics, validate event payloads/deduplication, confirm recovery/monitoring, then review launch evidence. No paid upgrade is assumed.
6. **Future business features.** Pre-orders, refunds and additional fashion requirements need independent approval and verified policy.

## Future analytics contract

Use canonical backend product IDs consistently across product views, lists, cart and checkout. Monetary events use numeric amounts in NGN, with explicitly documented shipping/tax/discount inclusion; do not treat displayed starting prices as accepted order totals.

| Event | Trigger and ownership |
| --- | --- |
| `view_item_list`, `select_item`, `view_item` | Real visible catalog/list selections and product views; consistent item IDs and list context. |
| `add_to_cart`, `remove_from_cart`, `view_cart` | Confirmed local cart changes or cart view, with actual selected items/quantities. |
| `begin_checkout` | Entry to a usable checkout with real cart items, for guests and signed-in customers. |
| `add_shipping_info` | Successfully accepted shipping step, not each keystroke. |
| `add_payment_info` | Accepted payment-method/initiation step, never payment success. |
| `purchase` | Verified backend payment only, immutable order amounts and unique backend transaction ID; idempotent across webhook retries and return-page refreshes. |

Preserve `checkout_type: guest | signed_in` across checkout and payment confirmation. Guest purchasing must not require account creation, but secure order access, recovery and abuse controls need their own contract first. Do not use emails, phone numbers or addresses as transaction identifiers, event parameters, URLs or analytics user IDs.

Choose one deduplicated purchase-emission design during implementation; sending the same purchase from browser and server without coordination is not acceptable. Store event-delivery/deduplication state only through separately approved backend changes. Guest and signed-in funnel conversion/abandonment must use documented denominators, consent status and available observations; payment-provider transitions and missing consent can limit attribution. No analytics is activated by this document.

## External confirmations and verification gaps

### Gold pricing update — 4 December 2026

- Local implementation: explicit carat/weight piece inventories, shared private manual supplier rates, authoritative option pricing throughout catalog/bag/checkout and saved order weights. Existing fixed-price and legacy products remain supported without automatic conversion. Current-rate automation, profit settings and supplier-source confirmation remain pending.
- Additive migration `0009_gold_options` passed an isolated transactional PostgreSQL schema check and was applied to the owner-confirmed development/test database on 4 December, correcting its catalog schema mismatch. Read-only storefront/admin product handlers returned 200 afterward. Production migration, concurrent stock verification and owner visual checks remain pending. Tests do not establish production readiness or traffic capacity. See `docs/gold-pricing.md` and the journal for boundaries and checks.
- Admin banners now have integrated list/create/edit, managed-image upload, explicit activation and stable display order. Real uploads and rendered/homepage verification remain pending; reference artwork access remained limited. See `docs/admin-banners.md`.
- Whole-gram ranges now allow one maximum and shared piece count per product/carat, using numeric −/+ selection from 1g to the maximum. Different weights stay distinct in the bag but reserve pieces from the same pool. Migration 0010 passed isolated PostgreSQL preservation checks and was applied to the confirmed development/test database. Existing exact-weight products are not auto-converted; customer records, provider state and production deployment were not changed. Owner visual/keyboard and PostgreSQL concurrency/load verification remain pending.
- Admin access, 13 December 2026: every admin API route now requires a declared permission (super admins hold all; existing admins are seeded with all by migration 0011). Settings General/Delivery and User roles are integrated with the API. The migration passed upgrade/downgrade on a throwaway local PostgreSQL only; it has not been applied to development or production databases. Owner policy confirmation and browser checks remain pending. See `docs/admin-settings-user-roles.md`.

- Owner: final canonical domain, actual delivery areas/fees/timelines, contact/support details and legal business identity.
- Owner: product authenticity evidence, materials/carat claims, care guidance, returns/cancellations/privacy/terms; do not invent guarantees or certifications.
- Owner/provider: pre-order and refund policies only if those future scopes are approved; current payment stage remains sandbox.
- Google: property ownership and appropriate access for Search Console, GA4 and any Merchant Center/Business Profile requirements; setup and eligibility are unverified, not activated.
- Hosting/storage: correct branch/credentials/origins, public catalog image policy, bucket CORS, free-tier ceilings, cold starts, logs, backups and restore responsibilities. Do not copy secret values into documentation.
- Live: production login, catalog metadata/indexing, media upload, checkout, webhook delivery and operational alerts remain unverified here. Inaccessible historical HTTP attempts do not establish an outage.
- Metrics: sessions, revenue, conversion, abandonment and organic visibility are unknown until valid evidence is supplied. Unknown is not zero.

## Checks for this delivery

- Isolated frontend transport/read tests: `node --test scripts/test-login-proxy.mjs scripts/test-profile-proxy.mjs scripts/test-api-read.mjs` — 30 passed. These are mocked/unit checks, not production or browser evidence.
- Isolated backend selection: 41 passed (pricing, validation, signatures and contracts); see the journal for the exact command and exclusions. Two runs stalled at in-process HTTP tests and were interrupted; authentication/permission HTTP regressions did not complete. No live database or provider validation is claimed.
- Documentation checks cover changed-file scope, source references, private-draft ignore rules and the saved weekly schedule. No production mutations, payment transactions, browser/UI tests or application build are required for this documentation-only delivery.
