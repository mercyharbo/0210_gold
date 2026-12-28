# Admin overview

Updated for F25 on 29 December 2026. The dashboard uses the existing dashboard.view permission. The separate channel report requires inventory.reports or super admin access.

## Reference and layout

The owner selected [Rakibul Ism's ecommerce dashboard](https://dribbble.com/shots/27131185-E-Commerce-Admin-Dashboard-UI-UX-Design-Sales-Management-SaaS).
The original public artwork was downloaded to temporary storage and inspected directly; no generated image or alternative design was used. The artwork itself crops part of the right/bottom edge.

The inspected composition has four equal summary panels, horizontal icon/value groups, a wide trend panel beside a narrower product panel, and recent orders below. Main content padding is approximately 30px and panel gaps approximately 12px when normalized to typical desktop scale. The implemented preset spacing uses 20–24px panels, 16–20px gaps and a 3:1 desktop content split. The approved attention panel occupies the lower-right column. Cards stack on smaller screens; the existing sidebar, header, General Sans and semantic red theme remain.

This is an Operate surface: quickly understand verified receipts, orders and current operational concerns. No decorative gradients, fictional growth figures, customer analytics or export controls were added. Layout fidelity remains subject to the owner's visual review; no browser was used.

The recent order table stacks on narrower screens. Payment and decision states remain separate. Paid orders awaiting acceptance or declined show their decision status in place of delivery progress. Recipient names use the shipping snapshot's name field with a fallback for older orders. Users only see links for pages they can access.

## Read contract and metric definitions

`GET /v1/admin/overview?period=30d` accepts `7d`, `30d` (default), `90d`. The focused admin hook uses the automatic same-origin `/api/admin/overview` proxy and the shared validated SWR transport. No proxy registration is necessary.

- Verified administrator or super administrator required. Existing cookie/bearer authentication applies. This is read-only: no CSRF mutation, provider requests, order normalization or reservation writes.
- Inclusive Africa/Lagos calendar dates, including partial today. SQL uses an inclusive UTC start and exclusive UTC boundary at the following local midnight. The response records its generation time and reporting timezone.
- A qualifying receipt is `payment_received`, positive NGN amount, non-null charge ID, attached to a currently paid NGN order. The earliest qualifying receipt across all history is selected before applying the reporting dates. Duplicate receipts do not add another order or amount.
- Payment received includes delivery. Paid orders count the receipt cohort. Average order value divides those receipts by their order count on FastAPI, rounding half-up to two decimal places; empty values are zero.
- Orders placed and the newest five recent orders use creation dates and include guests and all payment states. Effectively expired unpaid orders display expired without changing stored state. Recipients come from saved shipping snapshots; no emails are returned or used to merge customer identity.
- Accepted sales include delivery on verified paid website orders that are accepted or predate the decision workflow. Unresolved decisions and declined orders remain in gross receipts, paid-order count and average paid order. Acceptance changes can therefore update historical accepted sales for the original payment period.
- Daily gross figures use receipt dates, with all missing dates filled with zero. Five top products from accepted and legacy paid orders rank by purchased quantity, then saved item amount and stable identity. Saved unit price times quantity excludes delivery. Deleted products retain snapshot names and have no editor link.
- Current stock includes active owned products in active categories. Available units subtract only live owned reservations and floor each product at zero. Low stock means one through five remaining units. Empty products are separate.
- Current attention counts cover pending paid decisions, payments under review, inspection holds, refunds needing follow-up (requested, failed, manual or review), accepted or legacy orders awaiting preparation and processing orders ready for dispatch. Supplier dispatch requires packaging. Counts can overlap and are independent of the reporting period.
- The existing channel report uses the displayed Lagos dates and keeps website receipts separate from Instagram, WhatsApp and offline collections. Staff-recorded deposits and balance payments count on receipt dates. Returns and refunds are not deducted. Lack of permission suppresses the channel request.
- Money is returned as decimal strings in NGN. Frontend numeric conversion is only for chart geometry; displayed money retains decimal strings. Exact daily figures are available in an accessible disclosure table.
- Sandbox-only figures are labeled explicitly. No profit, conversion, visitors, refunds, percentage comparisons or live-payment claims are inferred.

Queries are bounded to aggregate rows, at most 90 days and five product/order records. They run sequentially on the existing request session, with no per-order detail reads. Under concurrent writes, separate statements use the existing database transaction isolation; this is an operational overview, not a point-in-time accounting export. PostgreSQL query plans and live load remain unverified.

## States and verification

Initial reads show a matched skeleton. Changing period retains earlier results with their actual dates while the new key loads; cached data is not relabeled as the selected period. Failed refreshes show shared API feedback and preserve prior results; authorization failures suppress retained records. Manual refresh reloads both visible reports. Shared SWR reads also refresh periodically.

The admin layout retains noindex. No analytics events or external tracking are introduced. Chart animation is disabled; refresh motion and skeletons respect reduced-motion preferences. Real keyboard, responsive rendering and contrast checks remain for visual verification.

See the development journal for executed checks. Isolated tests never connect to customer databases or payment providers. PostgreSQL concurrency, query plans and owner desktop/mobile review remain unverified.
