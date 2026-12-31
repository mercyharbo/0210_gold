# 0210 Gold launch readiness

31 December 2026 · audited main at `d74e935` · engineering review

**Hold real-money checkout.** The site can be demonstrated in test mode. For a public enquiry-only launch, first confirm who receives enquiries, review both listings and prevent customers from submitting test orders or entering real payment details. A working storefront alone does not clear either launch.

## Evidence collected

| Check | Result | Interpretation |
| --- | --- | --- |
| Public HTTP reads | Home, Shop, Contact, checkout, login, sitemap and two product pages returned 200 on [the documented host](https://zero210-gold.vercel.app). | HTML responses only. No signed-in actions, browser rendering or claims about the deployed commit. |
| Search visibility | Home, Shop, Contact and both products had noindex and no canonical link. Sitemap had zero location entries. Login and checkout had noindex, nofollow. | Expected before launch. Keep private pages excluded. Allowing crawlers in robots.txt lets them see noindex. |
| Production build | TypeScript and Next build passed, 50 static pages generated. | Local build, separate from deployment. |
| Frontend tests | 598 passed, 6 failed across 604 tests. Ran 104 test files, excluding the browser script. | See failure analysis below. Existing local modification to scripts/test-api-read.mjs was left in place. |
| Repository lint | 27 errors, 8 warnings. | Includes untyped product and review code plus test naming violations. A successful build does not run this gate. |
| Backend | 566 passed, 3 skipped, one test-client deprecation warning with disposable PostgreSQL. | Live Bachs and remote catalogue suites deliberately off. |
| Database | Fresh local PostgreSQL upgraded through `0027_adjustment_reasons`. Alembic schema comparison failed. | Neither the deployed revision nor an upgrade of existing production data was verified. |

## Fix and verify in this order

### 1. Protect the public storefront now

- **Owner and storefront developer** — [Contact](https://zero210-gold.vercel.app/contact) and the footer expose a Gmail address and the previously supplied privacy phone. Email drafts are offered. No WhatsApp link appeared. Confirm these are intended for general enquiries or replace them in admin. Check the receiving inbox and phone with an approved test. Resend can wait for direct enquiries.
- **Merchandising** — [Braid Gold Chain Necklace](https://zero210-gold.vercel.app/products/braid-gold-chain-necklace) and [Orbit Beaded Bracelet](https://zero210-gold.vercel.app/products/orbit-beaded-bracelet) both advertised a starting price of ₦135,700 with 18K, 22K and 24K options. The necklace was available to order and the bracelet in stock. Matching prices do not prove a pricing error. Verify each advertised minimum is selectable, reconcile weights and purity with supplier evidence, confirm stock and image rights, then compare each final quote with grams × approved selling rate. Check that workmanship and profit are included once and any delivery charge matches the approved policy. See [pricing rules](../backend/docs/dual-gold-rates.md).
- **Engineering** — separate public enquiries from test checkout. Before promoting an enquiry-only site, enforce the restriction on the server and remove public purchase prompts leading to sandbox checkout. Keep sandbox testing isolated. Confirm the FAQ, terms, returns, privacy and shipping pages describe the chosen mode. Keep indexing off until the public experience is approved.

### 2. Restore a reliable release check

| Failing area | Evidence and next acceptance check |
| --- | --- |
| Two fixed-price conversion tests | The fixture carries seven units. The current [pricing component](../components/admin/products/product-pricing-fields.tsx) guards stocked gold products even in draft. Test a genuine zero-stock draft through save and reload, then prove stocked and reserved pieces cannot lose stock through conversion. Confirm the current backend contract before changing the guard. |
| Three preference recovery tests | The harness selects the first function component and one simulated submit lacks preventDefault. Exercise the actual form with an expired session, failed refresh and retired categories. Require no stale account data, no duplicate save and explicit review of invalid choices. These failures alone do not establish a production account leak. |
| One admin overview test | The test expects a large control while the page uses medium. Align with the approved design and independently verify keyboard scrolling and bounded panels. |
| Schema comparison | [Migration 0024](../backend/alembic/versions/0024_rate_history.py) creates ix_gold_history_pair on karat, basis, recorded_at and id. The [model](../backend/app/modules/pricing/models/gold.py) omits it. Align metadata and preserve the index. Repeat upgrade and alembic check on a fresh cluster. Never blindly apply the suggested drop. |

Run repository lint, the full automated suites and build from a clean checkout. Record a green baseline in continuous integration. No GitHub Actions workflow was present in this checkout.

### 3. Prove checkout, fulfilment and refunds before taking money

- **Backend** — [Bachs adapter](../backend/app/integrations/bachs_provider.py) rejects non-sandbox keys and explicitly creates a sandbox client. A credentials change alone cannot activate payments. Review the refund adapter, provider permissions, live return URLs and signed webhook destination together. Keep production disabled until separately authorised. Replace hard-coded sandbox statements across checkout, status, refunds and policies only when the deployed mode warrants it.
- **QA** — on an isolated deployment use test details for both guest and signed-in purchases. Verify unavailable variants, changed prices, stale five-minute quotes, abandoned 30-minute holds and offline competition for the last unit. Exercise cancellation, delayed callbacks, duplicate events, wrong amounts and retry after interruption. Require one paid order, one stock deduction and one receipt per successful transaction. Never fulfil on browser return alone. [Commerce checks](../backend/docs/commerce.md)
- **Operations** — rehearse supplier acceptance, rejection, packaging, dispatch and delivery. Confirm the customer sees a 24-hour confirmation target within the seven-calendar-day total. Rehearse card refunds and the [manual follow-up queue](../backend/docs/refunds.md) for unsupported methods. Keep cases open until repayment is independently verified. No automatic wallet credit.
- **Notifications** — order email defaults off. Verify sender, recipient, delivery, retry handling and a running scheduler before promising automatic updates. If deferred, assign manual monitoring and test how guest customers recover their orders. Separately exercise signup verification and password reset. [Email operations](../backend/docs/order-email.md)

### 4. Verify deployment and recovery

- **Security and privacy** — the proxy checks write origins and forwards CSRF headers. The payment handler checks identifiers, amount, currency and status. The observed homepage sent HSTS. Verify production cookie flags, allowed origins, account separation, staff roles, signed callbacks, rate limits, log redaction, dependency advisories and browser security headers in staging. Review localhost entries in the [deployment example](../backend/docs/render-deployment.md). These observations are not a security certification. Approve and implement [retention rules](privacy-retention.md) before publishing deadlines.
- **Data and resilience** — confirm deployment revision and database separation, preserve existing records, rehearse migration against a sanitised copy and restore a backup into isolation. Reconcile order, payment and inventory counts. Record recovery time, possible data loss, responsible operator and rollback procedure. On failure pause new orders, preserve payment evidence and reconcile pending attempts before reopening.
- **Capacity** — run staged traffic against an isolated representative dataset. Measure cold starts, concurrent signups, catalogue reads, competing checkouts, 95th-percentile latency, errors, database pool waits and final totals. Record the tested limit and alert owner. Local race tests alone do not establish free-host capacity. [Reliability guide](../backend/docs/reliability.md)

### 5. Approve public discovery and monitor

Confirm the final domain. Check keyboard access, zoom, focus, slow connections and mobile layouts including iPhone Safari. Verify analytics refusal and withdrawal, no personal information in events, and one verified purchase event per transaction for guests and members. Confirm newsletter availability or hide the invitation. After approval configure SITE_URL and SITE_INDEXABLE, rebuild and recheck canonical links, product structured data, sitemap entries and private exclusions. Monitor support requests, failed checkouts, outstanding refunds and stock mismatches after release.

## Scope limits

Read-only public requests and isolated local checks. No browser, customer session, live payment, provider email, hosted database operation, production load test, configuration change or release activation. No independent legal review. The local tests, public observations and historical project notes are separate sources of evidence.
