# Product and profile reviews: junior integration guide

Status: product submission/public reads and profile list/edit/delete are integrated locally in PR #2, reviewed on 5 December 2026. This guide remains the contract and maintenance reference; browser and live-account verification are pending.

## 1. Access rules

Anyone can read approved product reviews without signing in. Creating/editing requires a verified signed-in account with an account-owned **paid order containing that exact product**. An account alone is insufficient. Guest checkout cookies and guest purchases do not grant review eligibility, and signing in does not attach old guest purchases by email. The backend owns these checks; never grant permission from a browser flag or query parameter.

## 2. Files to connect

| File | Responsibility |
| --- | --- |
| `components/catalog/product-detail.tsx` | Active product composition; already renders the new review section |
| `components/catalog/product-reviews.tsx` | Public list, server rating summary, loading/error/empty states and pagination presentation |
| `components/catalog/product-review-form.tsx` | Account-aware rating/comment form; owns the create/edit PUT |
| `components/profile/profile-reviews-tab.tsx` | Paginated account review read and selected edit dialog |
| `components/profile/profile-review-dialog.tsx` | Existing edit form; owns its PUT |
| `components/profile/profile-review-delete.tsx` | Confirmed deletion through the existing DELETE |
| `lib/validations/review-read.ts` | Runtime validation of public and account review reads |
| `types/reviews.ts` | Existing aliases plus `PublicProductReviews` |
| `types/api-schema.d.ts` | Generated backend contracts; do not edit manually |

Do not connect `components/index/product-details/product-reviews.tsx`. It is unused legacy code, includes obsolete identity fields/submission logic and calculates a fallback rating. Do not import its actions or fetchers.

## 3. Endpoints and envelopes

All browser reads use same-origin `/api/**`; the proxy forwards to `/v1/**` without endpoint registration. Responses keep `{success,status,message,data}` and failures keep `{success,status,error:{code,message,fieldErrors?}}`.

| Method and browser URL | Purpose | Successful data/message |
| --- | --- | --- |
| `GET /api/catalog/products/{slug}/reviews?page=1&page_size=24` | Public approved reviews | `PublicReviewPage`; `Product reviews loaded.` |
| `GET /api/account/reviews/{product_id}/eligibility` | Verified account, exact product UUID. Returns account ID, product ID, eligibility and nullable own review. | `ReviewEligibility`; `Review eligibility checked.` |
| `GET /api/account/reviews?page=1&page_size=24` | Customer's pending/approved/rejected reviews | `Page_ReviewData_`; `Your reviews loaded.` |
| `PUT /api/account/reviews/{product_id}` | Create or update one owned product review | `ReviewData`; `Your review has been saved.` |
| `DELETE /api/account/reviews/{product_id}` | Delete the customer's review; no body | `{deleted:true}`; `Review removed.` |

All four return HTTP 200 on success. PUT and DELETE take the backend **product UUID**, not the review ID or slug. The public read takes the encoded product slug. Pagination is one-based, defaults to 24 and allows at most 100 per page. PUT is both create and edit; do not substitute POST/PATCH.

```json
{"rating":5,"comment":"The piece matches the description."}
```

Rating must be an integer 1–5. Trim comment text and enforce 1–2,000 characters. Send only these fields: no name, email, customer ID, status or verified-purchase flag. Use `ReviewBody`/`ReviewData` and `PublicReviewPage` generated aliases instead of handwritten competing contracts.

## 4. Public display

Add a focused `useApiRead<PublicProductReviews>` hook with slug, page and page_size in the key. Use the shared fetcher; no feature-local fetcher, store copy or server action. Connect it inside the owning review component and reuse the current presentation props (`reviewResults`, `isLoading`, `errorMessage`, `onRetry`, `onPageChange`) rather than passing fetched data through unrelated parents.

Use the returned `average_rating` and `rating_count` directly. `average_rating` is a two-decimal string or null when no reviews exist. Never calculate an average, default to five stars or treat an unavailable read as an empty list. Public items contain `id`, `author_name`, `rating`, `comment`, `verified_purchase` and `created_at`; they contain no email, customer ID or moderation note.

Show loading only before the first result, preserve visible data on background errors, offer GET retry through `mutate`, and show a genuine empty state only after successful empty data. Use backend total/page/page_size for Previous/Next. Encode slug values in request keys. Reset the public page to one when the displayed product changes.

## 5. Product submission and account editing

Keep the public rating, pagination and approved reviews independent of authentication. Show “No reviews yet” after a successful empty result. A resolved account profile enables the private eligibility read. Render no prompt or writing controls for guests, unknown eligibility, failed reads, mismatched accounts or products, or accounts without a qualifying purchase.

An eligible buyer chooses “Write a review” or “Edit your review” to open the form. Prefill only their own rating and comment. Key the editor by account and product, clear private reads on logout, and refresh eligibility with review lists after changes. The PUT independently enforces the paid purchase. Preserve drafts on write failure, including `403 PURCHASE_REQUIRED`. The shared stars use native keyboard-accessible radio inputs.

Inside the owning form/dialog, import `useApiRequest` directly. Keep `execute('put', '/account/reviews/' + productId, values)` visible in its submit handler. The hook obtains fresh CSRF automatically for cookie writes; do not repeat token/header handling or put mutations in read hooks/stores. Validate with React Hook Form/Zod, focus the first invalid field, show inline errors and prevent duplicate submits.

Show the returned server message through the shared toast. New or changed content becomes pending moderation, so it must not be inserted into the approved public list immediately. An identical resubmission preserves its current approval state; inspect the returned `status` instead of always telling the customer it is pending. Reset/close only on confirmed success, then refresh affected account/public GET keys. Distinguish a saved write followed by failed refresh from a failed write; retry the GET, not the PUT.

## 6. Profile list and deletion

Implement a typed, paginated account review read using `useApiRead`; no default empty array before a successful response. Preserve server ordering and status. `ReviewData` supplies `product_id`, not product name/slug; the existing `ProfileReview.product` display metadata is optional. Keep a neutral “Product review” fallback if metadata is unavailable. Do not fabricate names, fetch the entire catalog/order history or guess a product URL from its UUID. Product-page context already supplies the product ID/slug.

Put DELETE directly in the owning handler, with the product ID and no body. Reuse `ConfirmDialog`; prevent duplicate submission and dismissal while deleting. On failure, retain the dialog/data and show the server message. On success close and revalidate affected reads. Deletion is idempotent even when no owned review exists and cannot delete another customer's review. Do not modify admin moderation APIs.

## 7. Errors, verification and boundaries

Use `ApiFeedback` for list errors and shared toasts for mutations. On the product page, private eligibility failures hide the editor silently. Map `rating`/`comment` field errors inline. Preserve the backend's safe messages: 401 requires sign-in, 403 can mean unverified identity, rejected Origin/CSRF or `PURCHASE_REQUIRED`, 404 can mean a missing product, 422 invalid input, and 500/503 service failure. Do not relabel all 403 responses as lack of purchase or redirect through a new component effect.

Verify public anonymous reads; rejected guest and non-purchaser writes; successful eligible creation/editing; moderation status and identical retry; confirmed deletion; pagination; field validation; loading/error/retry; input preservation and saved-write/failed-refresh recovery. Use mocked dependencies first. Run TypeScript, changed-file lint and focused regressions; respect the no-browser boundary unless explicitly changed.

Keep account pages noindex and excluded from analytics. Preserve product metadata/indexing and existing consent-aware product events; add no review analytics, invented structured ratings or customer content in analytics. Types were regenerated locally with the backend preparation; after future schema changes use the current backend's OpenAPI and `npm.cmd run api:types`, never manual declaration edits.

Tracking and product/profile review requests are now integrated locally. No real customer writes, provider calls, live moderation workflow, remote database concurrency or deployed behavior were verified by these mocked checks.
