# 0210 Gold launch readiness

## 1 January 2027 — L01–L09 follow-up

The owner chose to keep the public checkout in **sandbox mode**. Use test accounts and test data only. Test payments can affect application records. Do not dispatch test orders or enable live Bachs credentials, customer email or indexing. The support destinations, product records and launch domain remain unchanged pending owner review.

| ID | Completed and verified locally unless specified | Remaining release evidence |
| --- | --- | --- |
| L01 | 606 frontend tests passed. TypeScript, production build and lint with zero warnings passed. Database metadata now preserves the history index created in 0024. Fresh upgrade and comparison passed. 569 backend passes, three live checks skipped and one warning. | Run the release checks from a clean checkout before launch. |
| L02 | Added framing, MIME type and referrer protection. Corrected the production origin example. The offline configuration check reports configuration categories without exposing credentials. | Verify hosted cookie flags, origin allowlist, authentication redirects, permissions and dependency review. Hosted settings require a separate check. |
| L03 | Six public price lookups confirmed that the two published pieces share a 1 g minimum selection across the three listed purities. Added a read-only report for price and availability review. | Obtain supplier confirmation of weights, purity, costs, photos, stock and delivery charges. Check actual weighed totals against selling rates. |
| L04 | Retired the old Paystack verification handler with HTTP 410 and removed its client. Added an early test checkout notice. Existing Bachs verification, duplicate-event handling and manual refund review remain in place. | Complete the hosted sandbox journey with test identities, signed callbacks, cancellations and refund evidence. Review and authorise a separate live-mode implementation and controlled test before commercial launch. |
| L05 | Checked disabled email behaviour, sender configuration, queue delays and retry tests. Hid newsletter invitations while signup is unavailable. | Resend remains deferred. Assign manual order follow-up before any real sale. Confirm the public contact details, verified sender, scheduler and delivery separately. |
| L06 | Five local bursts of ten simultaneous order attempts against five units each. 25 holds and 25 expected stock conflicts. In a focused run, p95 was 364 ms and maximum 384 ms. | The test uses an in-process API and disposable database with prepared quotes. Measure hosted latency, signup, browsing, cold starts, pool waits and sustained throughput in isolation. |
| L07 | Restored a stopped local PostgreSQL snapshot into a separate directory, compared revision 0027 and synthetic probe counts, and exercised the monitoring SQL. | Verify hosted backup coverage, rehearse recovery on an isolated copy with reconciled orders and receipts, measure recovery time and test alerts. |
| L08 | Reviewed checkout heading, warning, contact link, form labelling, keyboard navigation tests and zoom settings. | Browser testing is pending. On mobile and desktop check text zoom, focus order, address entry, bag changes, errors and payment return using test details. |
| L09 | Blocked additional unsafe canonical host values. Tested prelaunch exclusions, private indexing controls, sitemap logic and consent-aware analytics. | Confirm the final domain, test consent and transaction deduplication on deployment, then separately approve indexing, Search Console and analytics activation. |

### Public price evidence

On 31 December 2026 the public API returned the following amounts for each item. The same 1 g starting selection explains the identical advertised minimum. These public selling prices still need supplier confirmation of availability and actual weight.

| Product | Source | 18K | 22K | 24K |
| --- | --- | --- | --- | --- |
| Braid Gold Chain Necklace | Supplier | ₦135,700 | ₦148,230 | ₦168,340 |
| Orbit Beaded Bracelet | Owned stock | ₦135,700 | ₦148,230 | ₦168,340 |

### Repeatable checks

From the backend directory, use the project virtual environment. See [local PostgreSQL setup](../backend/docs/reliability.md) for PG_TEST_BIN.

- `python -m app.launch_check` inspects settings offline. Resolve any CHECK lines on the intended host. On the developer machine, production cookies, origin, CORS and payment returns were flagged as expected for a local setup.
- `python tests/run_local_commerce.py tests` runs the suite on a disposable database with external integrations disabled. Run `python tests/run_local_commerce.py -s tests/test_launch_capacity.py` separately for the timing report.
- `python tests/run_local_commerce.py --restore-drill` tests migrations, schema comparison, monitoring queries and recovery using an isolated loopback cluster. It never backs up the hosted database.
- Review [launch monitoring SQL](../backend/docs/launch-monitor.sql) on an approved database with read-only access. Investigate missing rates and duplicate charges before selling. Review pending paid orders and unresolved refunds with operations. Check the worker if enabled email is more than five minutes overdue. This query does not send alerts.

The initial broad runs had intermittent failures. Five operations and notification cases passed in isolation. Another run was interrupted for over 23 hours, leaving test holds expired. Time-sensitive fixtures now start at creation. Production hold durations are unchanged.

## Original audit — 31 December 2026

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
