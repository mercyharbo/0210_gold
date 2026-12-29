# Admin Customers and Reviews integration handoff

## Current boundary

**Integrated on 7 December 2026.** Customers, customer details/order history and the Reviews queue read live data through SWR, and the moderation dialog saves approve/reject decisions with `PATCH /admin/reviews/{id}`. The preview fixtures, `AdminDemoNotice` and preview controllers were removed; the controllers are now `admin-customers.tsx`, `admin-customer-detail.tsx` and `admin-reviews.tsx`. Bulk moderation stays unconnected. The unused `customers-client.tsx`, `reviews-client.tsx` and legacy Reviews `actions.ts` remain unconnected. The steps below are kept as the integration record; section 7 lists checks still owed against a real backend and browser.

## Design references and adaptation

- The customer directory uses a table with compact rows on narrow screens. Only the four metrics use individual cards. Customer records are rows. The four counts cover all customer accounts and stay fixed when searching or filtering.
- Paying customers have at least one currently paid account order. Repeat buyers have two or more. New accounts joined in the past 30 rolling days (UTC). Guest orders never contribute. The list counts every account order and includes delivery in paid totals.
- Customer details shows contact links and ID copying, then separate Total paid, Orders and Paid orders cards. The history links to each order using its first saved item and full reference. Payment and delivery remain separate on small screens. If either read returns 401 or 403 the page hides both records.

## 1. Start with these files

| Responsibility | File |
|---|---|
| Customer directory controller | `components/admin/customers/admin-customers.tsx` |
| Directory loading/error/empty/data presentation | `components/admin/customers/customers-view.tsx` |
| Customer table, controls and global counts | `components/admin/customers/customer-table.tsx`, `customer-toolbar.tsx`, `directory-metrics.tsx` |
| Customer detail controller | `components/admin/customers/customer-detail-preview.tsx` |
| Contact and purchase-summary presentation, loading/error | `components/admin/customers/customer-detail-view.tsx` |
| Customer order history | `components/admin/customers/customer-orders.tsx`, `customer-order-table.tsx` |
| Review controller, search and filter sheet | `components/admin/reviews/admin-reviews.tsx` and `review-filters.tsx` |
| Review table and row menu | `components/admin/reviews/reviews-table.tsx`, `review-actions.tsx` |
| Rating filter sheet | `components/admin/reviews/review-filters.tsx` |
| Full review and private moderation information | `components/admin/reviews/review-detail-sheet.tsx` |
| Approve/reject form | `components/admin/reviews/moderation-dialog.tsx` |
| Preview-only records and paging | `lib/admin/customer-review-demo.ts`, `lib/admin/demo-pagination.ts` |
| UI controls | `stores/admin-customers-ui.ts`, `stores/admin-reviews-ui.ts`, matching hooks in `stores/hooks/` |
| Generated-contract aliases | `types/admin-customers.ts`, `types/admin-reviews.ts`, existing `types/admin-orders.ts` |
| Read schemas and private-note validation | `lib/validations/admin-customer-review.ts` |

Paths without a directory in a row refer to the same feature directory as the first file. Route pages stay thin. All new feature files remain below 200 lines.

## 2. Use the correct endpoints

Browser requests always use the same-origin proxy. These paths map automatically to `/v1/**` in FastAPI; no registration or allowlist is needed.

| Browser request | Purpose |
|---|---|
| `GET /api/admin/customer-metrics` | Global customer counts for administrators |
| `GET /api/admin/customers?q=ada&page=1&page_size=24&buyer=repeat&sort=paid_total&direction=desc` | Search name, email or phone. Filter by paid order count with all, unpaid, once, paying or repeat. Sort by joined (default), name, orders, paid_orders or paid_total, using asc or desc (default). |
| `GET /api/admin/customers/{customer_id}` | Profile and summary; ID is an **opaque identity string**, not necessarily UUID |
| `GET /api/admin/orders?customer_id={customer_id}&page=1&page_size=24` | That account's saved order history |
| `GET /api/admin/reviews?status=pending&q=pendant&rating=5&page=1&page_size=24` | Review moderation queue |
| `PATCH /api/admin/reviews/{review_id}` | Approve/reject using the **review UUID**, not product/customer ID |
| `POST /api/admin/reviews/bulk-moderate` | F28 sends one atomic decision for selected review IDs on the current page |

F28 defaults to pending reviews. Status and rating are in the shared Filters sheet. Reset keeps search. Changing page or filters clears selection. Approve and reject require their respective permissions. A bulk note applies to every selected review and blank means clear. Confirm replacement when any selected review already has a private note. Use individual moderation to retain different notes.

All require a verified identity and database-owned `admin`/`super_admin` role. Cookie writes also require trusted Origin and CSRF; `useApiRequest` handles CSRF automatically. Never add bearer tokens, backend origins or secrets to components.

Pagination is one-based; `page_size` is 1–100. Read `items`, `total`, `page`, `page_size` from `response.data`. Do not derive total count from the current page. Customers are newest joined first with an ID tie-breaker. Search is literal/case-insensitive over name, email or phone; `q` is at most 200 characters.

Reviews are newest created first with an ID tie-breaker. Optional `status` is `pending`, `approved` or `rejected`; for All, **omit** status. Optional `rating` is an exact integer 1–5; for All ratings, omit it. Search matches comment, current reviewer name/email or current product name. All filters apply before total and pagination. Reset page to 1 after filter changes; build queries with `URLSearchParams` and encode path identity IDs.

## 3. Keep reads in focused admin hooks

Add `useAdminCustomers`, `useAdminCustomer` and `useAdminReviews` to `hooks/use-admin-endpoint.ts`, using existing `useApiRead<T>(key, { dataSchema })` and the schemas listed above. Reuse `useAdminOrders` with `customer_id` for history. Import each hook in the component consuming its data; do not place reads, errors or records in Zustand.

Preserve central SWR rules: no focus refresh; ordinary mounted reads refresh silently every five minutes. Initial reads without data show the matched skeleton. Background reads retain visible records, selections and form drafts. Manual retry calls the relevant `mutate`. A failed request is not an empty result.

Hide cached private records/actions after 401/403; show the existing safe API feedback. Customer 404 `CUSTOMER_NOT_FOUND` also covers administrator profiles. Do not identify an inaccessible profile as a customer. Customer order history has independent loading/error/retry/pagination.

## 4. Render the supplied data

F26 directory update (2026-12-29). Display `purchase_count` and `purchase_total` from the server. These include paid account orders that were accepted or required no acceptance. Use `purchases` and `purchase_total` for sorting. The buyer filters use the same rule, including `unpaid` for zero purchases. The separate customer metrics read covers all customer accounts regardless of search and filters. Reset filters inside the shared sheet and preserve search.

Customer `profile` contains ID, name, email, first/last name, optional phone, role and timestamps. `order_count` includes all account-owned orders; `paid_order_count` counts currently paid account-owned orders; `paid_total` sums their totals **including delivery**, as an exact two-decimal NGN string. Format only; never compute totals, average values or payment outcomes in the frontend.

F27 uses the same purchase fields for individual profiles. Only request history with `orders.view` or `customers.view_order_history`. Only enable order links with `orders.view`. Super admins have both permissions. Never match guest purchases by email. Check the signed-in customer ID and requested page before showing orders. Show delivery progress only when a paid order can be fulfilled. Expand Order activity to review recorded events in Lagos time.

Admin reviews supply rating, comment, status, customer/product IDs, verified purchase, created/updated timestamps, private `moderation_note`, opaque `moderated_by`, plus nullable `customer` and `product` summaries. Names, emails and images are current metadata, not purchase-time snapshots. Null summaries are supported; retain IDs and clear unavailable labels. Reuse thumbnail loading fallback. Do not issue per-row product/customer requests.

There is no separate moderation timestamp; `updated_at` is the record update time. Do not invent moderator names. Private notes, reviewer emails and IDs must never appear in public review payloads, notifications or analytics.

## 5. Connect the owning moderation dialog

Keep React Hook Form responsible for the optional note. Import `useApiRequest` **directly inside** `moderation-dialog.tsx`; keep `execute`, method, endpoint and payload visible in its submit handler:

```ts
await execute('patch', `/admin/reviews/${review.id}`, {
  status: moderation.status, // approved or rejected
  moderation_note: values.moderation_note.trim() || null,
})
```

The transport adds `/api`. Note is optional/null, at most 2,000 trimmed characters. **Omitting it also clears the old note**, so initialize an existing note and send its intended complete value. Use `null` to clear. No name/email/comment editing fields belong in this payload.

Enable confirmation only after the integration and its tests are complete. Use RHF `handleSubmit`, inline validation/field errors and focus the first invalid field. Prevent duplicate submissions; preserve note and dialog after failures. A changed status notifies the customer without exposing the note. An identical status/note retry sends no duplicate notification. A missing review returns 404 `REVIEW_NOT_FOUND`. Never advance a row optimistically or simulate success.

After confirmed success, display the returned server message, close/reset the dialog, use the returned enriched review and revalidate affected `/api/admin/reviews` pages, public product-review pages, and `/api/account/reviews` keys where cached. Server-owned public rating summaries must refresh too. A failed refresh after a successful write must be described as a refresh failure, not a failed save. Keep notes after failed saves; do not reset them during background GETs.

Success messages are `Customers loaded.`, `Customer loaded.`, `Reviews loaded.` and `Review moderation saved.`. Display `error.message` from failures through shared feedback/toasts; use client fallback wording only for transport/malformed-response failures. Batch moderation requires 1–100 unique review UUIDs and the same decision/note; leave it unconnected here.

## 6. Remove preview mode completely

Replace preview controllers with consuming SWR components and pass real page records into presentation components. Remove fixture imports, local filtering/paging and `AdminDemoNotice` from these routes. Never fill missing live data with fixtures. Keep the disabled action explanation until actual mutations are tested. Preserve existing sidebar/header, layout, md selects, semantic colors and loading/error routes.

Admin pages already inherit private robots metadata and are excluded from analytics. Do not add events containing identities, review text or raw URLs.

Regenerate contracts from the running backend with `pnpm api:types` after any approved API change. Never hand-edit `types/api-schema.d.ts`. The contracts in this delivery were generated from the current local `create_app().openapi()` without starting a server or using customer data.

## 7. Check before handing back

- Authenticated admin, customer 403 and signed-out 401; opaque identity paths and real 404s.
- Search, all statuses, exact rating, combined filters and server totals across pages.
- Initial skeleton, empty, error/retry and background failure with preserved content/drafts.
- Approved/rejected actions, note limits/clearing, duplicate clicks, failures and refresh failure after success.
- No public private-note/email leakage; no guest ownership attachment; no monetary calculations.
- Owner visual review on mobile/tablet/desktop, table scrolling, keyboard focus and dialog focus return.

Focused delivered checks are recorded in the development journal. Real PostgreSQL concurrency/query plans and deployed/browser behavior remain unverified.
