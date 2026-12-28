# Admin orders

## F24 refund details

Choose **View refund** from **Admin → Refunds**, or **Refund management** on a declined order. The private route `/admin/orders/[id]/refund` requires order viewing and refund management permissions or super admin access. The queue uses the shared filter sheet. Resetting its filters preserves the search text.

The page shows the saved full NGN amount including delivery, original decline, audit events, latest attempt ID and any Bachs refund ID. **Refresh records** rereads the order and case. It does not initiate a provider operation. A mismatch or read error blocks writes. Private details are excluded from print and storefront analytics.

| Case | Staff workflow |
| --- | --- |
| Requested with no attempt | Review the order reference and amount, then confirm a full sandbox refund. The server checks eligibility. |
| Submitting, processing or review with an attempt | Use **Check with Bachs** for a saved provider ID. If missing, enter the matching Bachs refund ID for verification. |
| Failed with an attempt | Review the history before confirming a retry tied to that failed attempt. |
| Review without an attempt | Check eligibility with Bachs. No automatic resubmission. |
| Manual | Keep open for independent verification. There is no manual completion action. |
| Confirmed | Read-only. Original payment remains recorded as paid. |

The page reads `GET /api/admin/refunds/{orderId}`. Explicit submissions use POST on that path with an empty object or `retry_of`. Verification uses POST on its `/reconcile` subpath with an empty object or `provider_id`. FastAPI owns amounts, attempt identity, verification and notifications. After an uncertain response, check the saved records before continuing. The integration remains sandbox-only.

## F23 refund management

Open **Admin → Refunds** at `/admin/refunds`. Staff need both `orders.view` and `orders.manage_refunds` to open this queue. Super admins have access. Existing order viewers still see the summary status on their orders.

The queue reads declined orders through `GET /api/admin/orders?acceptance_status=declined`. It uses server pagination, 24 cases per page. Search by order reference, customer name or email. Open **Filters** to select a refund status and sort by original order date. The displayed request date comes from the decline decision when available. Otherwise the row labels the original order date explicitly.

Each row shows the full saved NGN total including delivery, the current refund status and guidance. Open the order reference for the existing order record. A manual case stays open pending independent verification. Refresh reads saved data only. No provider submission, reconciliation, retry or manual completion is available in this queue. Individual case controls belong to F24.

## F22 supplier procurement

Open **Orders**, select an order with supplier progress, then choose **Supplier procurement**. The private page at `/admin/orders/[id]/procurement` requires both `orders.view` and `orders.manage_procurement` or super admin access. The existing procurement API requires the procurement grant. The order page also reads the order to check eligibility. Owned stock has no supplier steps.

1. Record the supplier order reference after acceptance.
2. Record the payment reference, exact amount and three-letter currency of the payment already made to the supplier. This records evidence only. It cannot initiate a transfer or change customer payment status.
3. Record the inbound shipment reference and then the receipt reference in Nigeria.
4. Compare each received piece with its saved selection. Add one observation per actual piece, including extras. Leave missing pieces out. For gold, enter the measured grams and purity (for example, 18k). Review counts and record inspection notes. Any discrepancy puts dispatch on hold. Resolve it and repeat the full inspection. Gold without a saved comparison weight remains on hold.
5. After inspection passes, record the package reference. Packaging can notify the customer. Return to the order for dispatch once preparation has started. Carrier and outbound tracking stay in the delivery workflow.

The existing GET and POST at `/api/admin/procurement/{orderId}` use private staff history and the original positions of supplier lines. Every write requires review and uses shared CSRF protection and a fresh Idempotency-Key. After an uncertain response, retry the exact entry with the same key in the current form. After leaving the page, check history before attempting another entry. Conflicts refresh the order and supplier records. Successful updates refresh the order list and overview. Staff can still read history after dispatch.

F20 updates the Orders listing on 28 December 2026. Access requires `orders.view`. The existing single-order detail route remains separate.

## Reference and interface

The owner approved [Vinod Kumar Palli's Dribbble order-history table](https://dribbble.com/shots/14048642-Ecommerce-Order-History-Web-App-UI). Its original public image was downloaded to temporary storage and inspected directly. The implementation follows its plain white table, roomy rows, subtle separators and bottom pagination inside the existing admin shell, without the promotional background, stacked artwork or unrelated account navigation.

The list dropdown contains **View order details** and **Copy reference**. Overview order references also link to the same detail route. No cancellation, refund, export or bulk-selection controls were added.

The table groups the reference and Lagos placement time, customer and checkout type, payment and stored NGN total, and order progress. Smaller screens use stacked rows. A paid order can still be declined. A manual refund stays open until independently verified. Supplier stages refer to inbound procurement. Delivery progress appears for paid, accepted or legacy orders. Current visual and keyboard behaviour still needs browser review.

## Filters and API

`GET /api/admin/orders` forwards automatically to `GET /v1/admin/orders`. A focused `useAdminOrders` hook uses shared `useApiRead`, response validation and separate SWR keys; no per-endpoint proxy registration.

| Parameter | Contract |
| --- | --- |
| `page`, `page_size` | Existing one-based pagination; UI requests 24, backend maximum 100 |
| `q` | Optional literal case-insensitive reference, shipping `name` or email search; trimmed, maximum 200 characters; `%`, `_` and backslashes escaped |
| `status` | Existing awaiting_payment, paid, cancelled, expired or payment_review; expired includes effectively expired unpaid orders |
| `acceptance_status` | pending, accepted, declined or not_required for legacy orders |
| `procurement_status` | pending, ordered, supplier_paid, in_transit, received, on_hold, inspected or packaged |
| `refund_status` | requested, submitting, processing, failed, confirmed, review or manual |
| `fulfilment_status` | unfulfilled, processing, shipped or delivered; always restricts to paid orders |
| `checkout_type` | guest or signed_in; ownership is not inferred from email |
| `date_from`, `date_to` | Optional inclusive order-creation dates in Africa/Lagos, converted into inclusive-start/exclusive-end UTC bounds |
| `sort` | newest default, oldest, total_asc or total_desc; numeric stored amounts with stable ID ties and creation-date ties for total sorting |
| `customer_id` | Existing opaque-ID filter preserved; no customer directory selector added |

Choose **Payment confirmed** and **Pending decision** for orders ready for acceptance. Pending alone includes orders awaiting payment. Use **Inspection on hold** to find supplier issues or **Manual follow-up** to locate refunds requiring independent verification. Procurement and refund stages apply to different acceptance decisions, so filtering on both returns no matches.

All supplied filters combine with AND before both counting and pagination. Reversed/unsupported date ranges return a safe 422 `INVALID_DATE_RANGE` with `query.date_to`/`query.date_from` field errors. Malformed dates, invalid enum values and pagination/search limits use the existing validation envelope. Success message: **Orders loaded.** Swagger documents the actual parameters, authentication, examples and messages; frontend contracts were regenerated.

The existing per-order detail reads, expiry normalization, hold release and owner/admin authorization remain. This batch adds no other writes or provider calls. Per-record query cost and PostgreSQL query plans remain a later, separately scoped review; no production performance claim is made.

## State, dates and loading

- A feature-specific Zustand store holds filter values, requested page and date-popover UI state only. Components destructure named values/actions from `stores/hooks/use-admin-orders.ts`. No persisted storage, records, fetchers, requests, request errors or request loading live in that store.
- SWR reads stay in the consuming list component through the focused endpoint hook. Existing mutation architecture is untouched. Session cleanup resets the new UI store and existing admin cache-key rules already include these reads.
- Search stays outside the sheet. Changes reset the page and apply immediately. Reset filters in the sheet retains search. The empty-state action clears both. Done closes the sheet.
- Both dates use existing shadcn Calendar/Popover components with selection, clearing, labels, focus handling and inline range validation. No native HTML date input is used. All feature SelectTriggers explicitly use `size='md'` and controls match h-10. The visible timezone explanatory line was removed at the owner's request; date semantics remain documented here.
- Invalid date ranges suspend reads. Switching filters hides previous results while leaving the sheet available. Same-query refreshes retain records with shared API feedback on failure. Authorization errors suppress cached data. See [refresh policy](./refresh-policy.md).
- Admin noindex and exclusion from storefront analytics remain. No events, customer-data tracking or external scripts were added.

## Verification and remaining boundaries

Focused backend tests execute predicates against disposable SQLite records and mock HTTP dependencies; they cover combined filters, account/guest inclusion, literal search, real shipping-field names, Lagos midnight boundaries, effective expiry, numeric sorting, pagination, validation, administrator access and Swagger examples. Existing customer-order-history regressions also pass.

Frontend mocked checks cover state/reset, encoded queries, null read keys, shared schema validation, initial/background loading, authorization failures, pagination, md selects, Calendar popovers, copy success/failure and paid-only fulfilment presentation. See the journal for executed counts and commands.

Pending: owner desktop/mobile/keyboard review, deployed API behavior, PostgreSQL query-plan/concurrency verification. No live customer-data operations, provider requests, dependency changes, migrations, deployment, commit or push.

## F21 single-order details and actions

Open a paid order with a pending decision. Staff with `orders.view` and `orders.manage_delivery` can accept or decline the whole unfulfilled order once. Confirm all items before accepting. Record a private note of 1–1,000 trimmed characters. The staff view shows the recorded decision, actor, time and note. Print hides private decision information. Acceptance starts supplier tracking when applicable. Declining opens a refund request. Repayment remains a separate operation.

Order lines show saved product and variant codes, sourcing mode, selection and NGN amounts. When supplied, the saved selling rate, gold amount, rounding and revision explain the unit price. No live rate lookup or extra margin is applied. Older lines can lack breakdowns. Payment checks require `orders.reconcile_payments` alongside page access. A failed detail read hides write controls until refreshed.

The approved [Ecomiq reference](https://dribbble.com/shots/25689776-Ecomiq-Order-Details-Page-for-SaaS-E-commerce) was inspected from its full designer artwork before implementation. The approximately two-thirds/one-third content arrangement is reproduced using existing sans-serif type and semantic colors: back/reference/status/actions header; delivery progress/action, products, payment and history on the left; recipient, saved address and contact on the right. Columns stack on mobile. Unsupported maps, editable notes, shipping labels, duplicate and cancellation features are omitted. Current catalog thumbnails are shown where available, with neutral product icons as fallback; names and purchase values are never fabricated.

Admin order items include nullable `image_url` and `image_alt` fields. These are current catalog imagery, not purchase-time snapshots. One batched media query per order selects the first completed product image by position and link ID; repeated products share that result. Deleted products, missing images and unavailable storage URLs return null. Next.js Image displays the thumbnail and falls back locally after loading failure, without extra catalog requests. Customer order/quote contracts and stored snapshots are unchanged; no migration is needed. Replacing catalog images may change these thumbnails.

The admin delivery-progress card uses a subtle primary tint while retaining its red progress bars. The shared profile/tracking progress uses green completed steps with checkmarks, red current steps and neutral upcoming steps; delivered is green. Carrier and tracking fields remain available after dispatch.

`components/admin/orders/admin-order-detail.tsx` owns the typed `useAdminOrder` read. Initial absence uses `order-detail-loading.tsx`; loaded content survives background refresh failures. Invalid references do not request data; 401/403/404 suppress cached details. The admin layout retains noindex and all activity remains excluded from storefront analytics.

| Request | Behavior |
| --- | --- |
| `GET /api/admin/orders/{id}` | Authoritative snapshots, NGN amounts, ordered payment sessions, actor/fulfilment history and audit. Message: **Order details loaded.** |
| `POST /api/admin/orders/{id}/acceptance` | Send `decision` (accepted or declined) and private `note`. The server returns **Order acceptance decision recorded.** |
| `POST /api/admin/orders/{id}/fulfilment-transitions` | Confirm preparation/delivery, or submit dispatch carrier/reference. Message: **Order delivery status updated.** |
| `POST /api/admin/payment-attempts/{id}/reconcile` | Explicitly check the latest known unresolved Bachs session. Message: **Payment status checked.** |

Only paid orders with an accepted or legacy not-required decision can advance. Supplier orders must reach packaged before dispatch. Advance one step at a time: unfulfilled → processing → shipped → delivered. Dispatch requires carrier (1–100 characters) and tracking reference (1–200). The dispatch RHF form keeps failed inputs and maps field errors inline, focusing the first field. Identical retries return the existing result; differing tracking, skipped/backward transitions and unpaid orders conflict. Backend locks and authorization are preserved. Existing customer notifications are unchanged; no shipping email was introduced.

`order-decision.tsx`, `order-detail-actions.tsx` and `order-dispatch-dialog.tsx` call `useApiRequest` directly with visible endpoints/payloads and automatic CSRF. Dialog/order/action selection lives in `stores/admin-order-detail-ui.ts`, accessed through its named hook and reset on logout/unmount. RHF owns dispatch fields; SWR owns fetched records and request state is never placed in the UI store. Nothing advances optimistically.

After success, runtime-validated returned details populate the current SWR key, and mounted list/overview keys revalidate. Payment checks also refresh inventory, product and customer views. A successful action followed by failed refresh produces a separate warning, not a false failed-save message. Conflicts revalidate details. A contextual payment check is offered only for the latest attempt with a known session on an unresolved/review/expired order, excluding definitively failed attempts. It neither creates payment nor bypasses review; financial state is determined by existing verified Bachs effects only.

Mocked tests cover permitted states, sequential/repeated/conflicting writes, stale data, field limits, refresh failure, ownership-role/CSRF boundaries and reconciliation. A fake transaction lock exercises duplicate concurrent submissions; actual PostgreSQL concurrency remains unverified. No provider requests were made. Bulk fulfilment, refunds, administrator cancellation, tracking corrections, courier automation and shipping emails remain separately scoped.
