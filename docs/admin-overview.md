# Admin overview

Implemented locally on 3 December 2026. Source and automated checks are distinct from deployed or visual verification.

## Reference and layout

The owner selected [Rakibul Ism's ecommerce dashboard](https://dribbble.com/shots/27131185-E-Commerce-Admin-Dashboard-UI-UX-Design-Sales-Management-SaaS).
The original public artwork was downloaded to temporary storage and inspected directly; no generated image or alternative design was used. The artwork itself crops part of the right/bottom edge.

The inspected composition has four equal summary panels, horizontal icon/value groups, a wide trend panel beside a narrower product panel, and recent orders below. Main content padding is approximately 30px and panel gaps approximately 12px when normalized to typical desktop scale. The implemented preset spacing uses 20–24px panels, 16–20px gaps and a 3:1 desktop content split. The approved attention panel occupies the lower-right column. Cards stack on smaller screens; the existing sidebar, header, General Sans and semantic red theme remain.

This is an Operate surface: quickly understand verified receipts, orders and current operational concerns. No decorative gradients, fictional growth figures, customer analytics or export controls were added. Layout fidelity remains subject to the owner's visual review; no browser was used.

Owner-directed polish: the trend and top-product panels stretch to equal height on desktop. Recent orders and attention use matching `h-112` cards, with keyboard-focusable internal scrolling and hidden scrollbars. The admin layout overrides global storefront heading styling with sans-serif headings. The period select uses the existing `lg` size because that maps to `h-11`; `md` currently maps to `h-10`. Refresh also uses `h-11`. Status pills reuse the shared semantic StatusBadge; account-menu identity headers reuse Avatar with real initials and a neutral fallback.

## Read contract and metric definitions

`GET /v1/admin/overview?period=30d` accepts `7d`, `30d` (default), `90d`. The focused admin hook uses the automatic same-origin `/api/admin/overview` proxy and the shared validated SWR transport. No proxy registration is necessary.

- Verified administrator or super administrator required. Existing cookie/bearer authentication applies. This is read-only: no CSRF mutation, provider requests, order normalization or reservation writes.
- Inclusive Africa/Lagos calendar dates, including partial today. SQL uses an inclusive UTC start and exclusive UTC boundary at the following local midnight. The response records its generation time and reporting timezone.
- A qualifying receipt is `payment_received`, positive NGN amount, non-null charge ID, attached to a currently paid NGN order. The earliest qualifying receipt across all history is selected before applying the reporting dates. Duplicate receipts do not add another order or amount.
- Payment received includes delivery. Paid orders count the receipt cohort. Average order value divides those receipts by their order count on FastAPI, rounding half-up to two decimal places; empty values are zero.
- Orders placed and the newest five recent orders use creation dates and include guests and all payment states. Effectively expired unpaid orders display expired without changing stored state. Recipients come from saved shipping snapshots; no emails are returned or used to merge customer identity.
- Daily figures use receipt dates, with all missing dates filled with zero. Five top products rank by purchased quantity, then saved item amount and stable identity. Saved unit price times quantity excludes delivery. Deleted products retain snapshot names and have no editor link.
- Attention counts ignore the selected period: paid/unfulfilled orders, payment-review orders, and active products in active categories with available stock of five or fewer. Available stock subtracts only unexpired `held` reservations, and includes out-of-stock products.
- Money is returned as decimal strings in NGN. Frontend numeric conversion is only for chart geometry; displayed money retains decimal strings. Exact daily figures are available in an accessible disclosure table.
- Sandbox-only figures are labeled explicitly. No profit, conversion, visitors, refunds, percentage comparisons or live-payment claims are inferred.

Queries are bounded to aggregate rows, at most 90 days and five product/order records. They run sequentially on the existing request session, with no per-order detail reads. Under concurrent writes, separate statements use the existing database transaction isolation; this is an operational overview, not a point-in-time accounting export. PostgreSQL query plans and live load remain unverified.

## States and verification

Initial reads show a matched skeleton. Changing period retains earlier results with their actual dates while the new key loads; cached data is not relabeled as the selected period. Failed refreshes show shared API feedback and preserve prior results; authorization failures suppress retained records. Manual refresh and shared focus revalidation update data without polling.

The admin layout retains noindex. No analytics events or external tracking are introduced. Chart animation is disabled; refresh motion and skeletons respect reduced-motion preferences. Real keyboard, responsive rendering and contrast checks remain for visual verification.

See the development journal for executed checks. Isolated tests never connect to customer databases or payment providers. Pending: PostgreSQL concurrency/query-plan verification, deployment and owner desktop/mobile review.
