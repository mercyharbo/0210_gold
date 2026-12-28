# External sales and inventory

Apply Alembic through `0026_external_sale_lines` before using F15. Upgrade all workers before enabling sales with multiple lines. Earlier workers only handle the first product on returns. Existing sales retain their original records and read back with one line. Downgrade refuses to discard new sale lines or contact data.

Use the existing staff login and permission controls. Grant `inventory.view` for history, plus only the actions required below. History includes amounts and staff identifiers. Product editors can set opening counts when creating a product. Later receipts and corrections require inventory.adjust.

## View current inventory

Open **Inventory** in the admin sidebar. The page reads `GET /v1/admin/inventory/stock` with `inventory.view`. The admin product link separately requires `products.view`. Deploy the API before the website. F14 requires no new migration, configuration or permission grants for staff who already have access.

For example, `GET /v1/admin/inventory/stock?category=bracelets&availability_mode=owned_stock&availability=low_stock&page=1&page_size=20` lists bracelets with one to five pieces available. Use `q` to find a name, product SKU or active variant SKU. The search is case-insensitive and treats punctuation literally. Matching a variant returns its whole product. See the inventory section of `/docs` for all filters, examples and response fields.

- Each row is one product. The summary covers the complete filtered result across pages, including drafts and archived products. Category choices remain available with any filter. Stock availability alone does not establish publication or checkout eligibility.
- **Physical** is the recorded owned count after sales, including pieces held for checkout. **Reserved** counts only owned holds still valid at the displayed update time. **Available** excludes those holds. A deposit already removes the committed pieces from the recorded count. Keep those pieces separate when counting stock.
- Expand a product to see individual variants or gold options. These counts are part of the parent count. All weights in a configured range share the same pieces.
- Supplier products show the merchant's availability setting. Their three quantities are null and have no effect on physical totals. This page does not contact suppliers.
- Low stock covers 1–5 available pieces. Out of stock covers zero. The existing dashboard combines those two bands for active products in active categories only. Inventory includes the full catalogue.

Use **Refresh** to recheck after a sale or hold expiry. The visible page also refreshes periodically. The timestamp is shown in Lagos time. All stock figures use the same database snapshot. Reading inventory never creates or releases a reservation.

## Record a sale

Under `/v1/admin/inventory`, use the examples in Swagger with real product IDs. Each write requires an Idempotency-Key. Keep it for retries of the same operation by the same staff member. After a timeout retry that request before creating another entry. Keys and receipt references are unique across channels. Never enter customer names, bank details or credentials in notes or references.

With `inventory.record_sales`, open **Record sale** or search `GET /sale-products` by name or product or variant SKU using `q`. Supply `product_id` for an exact lookup. Only published products in active categories appear. Check selected items with `POST /v1/cart/quote` to see current website prices without creating a hold.

Optional `customer` data can contain a name, phone number or email. This creates no website account. Keep these fields out of references, logs and analytics. Sale history requires `inventory.view` and returns contacts only to staff who also have `inventory.record_sales`.

1. After receiving funds, POST `/sales` once for the entire payment. Send one unique sale reference, channel, receipt, amount received and 1–100 distinct entries in `items`. Each entry contains a cart `item`, current `availability_mode` and agreed `unit_price` in NGN. Range options require decimal grams per piece. The website price stays unchanged. The server rechecks selections, prices, reservations and shared stock under product locks. A failure rolls back the entire sale. All lines share one balance. Each line gets a stock movement, but the first movement alone carries the payment and receipt. Read `lines` for the complete sale. The top-level product, quantity and snapshot refer to the first selection for compatibility. The original single-item request is still accepted.
2. A deposit removes all committed owned pieces from sellable stock immediately. Physically separate them and exclude them from subsequent stock counts. Active website holds cannot be consumed by staff. Supplier sales never change owned counts. Record sales promptly since the API cannot see unreported sales.
3. GET `/sales?status=deposit` or filter by reference. POST `/sales/{identifier}/collections` with a fresh receipt and amount for each later payment. Only release the goods once the balance reaches zero. Completed means fully collected, with no delivery tracking implied.
4. POST `/sales/{identifier}/close` to cancel an open deposit or return a completed sale in full. Confirm restock only after checking that every owned piece is saleable and still matches the current option. If sourcing or options have changed, close without restocking and reconcile separately. Keep independent evidence of any repayment. Closing a sale neither issues nor verifies refunds.

## Review external sales

Open **External sales** with `inventory.view`. The page reads `GET /v1/admin/inventory/sales?q=BR-0002&outstanding_only=true&page=1&page_size=20`. Combine optional channel, status, exact reference, inclusive Lagos creation dates (`date_from`, `date_to`) and literal partial search across the sale reference and saved product names, product SKUs and variant SKUs. Enter business identifiers only. Customer contacts require the additional `inventory.record_sales` permission.

One matching line includes its entire sale once. Summary figures cover deposits and completed sales across all filtered pages. Collections include payments made after the selected creation dates. Cancelled and returned sales retain their historical receipts on each row and contribute nothing to the summary. These figures do not establish a refund or replace collection-by-receipt-date reports. Deploy the updated API before the page. F16 requires no migration beyond F15.

## Manage a single sale

Use **View details** or `GET /v1/admin/inventory/sales/{identifier}?page=1&page_size=20` with the sale UUID. Requires `inventory.view`. Every page includes all product snapshots, current totals and any closure record. Payment history is paginated by receipt, newest first. Staff names reflect current profiles. Missing names fall back to recorded identifiers. Customer contacts and the admin write controls additionally require `inventory.record_sales`.

For a payment or closure, send the current `sale.collected` as `expected_collected` in the existing JSON body and use a new Idempotency-Key per confirmed action. A changed total returns 409 SALE_CHANGED. Refresh the detail and review any additional payments. For an uncertain response retry the identical request and key. The field remains optional for legacy clients.

Only record money already received. Closing applies to the entire sale. Restore stock only after physically recovering every eligible owned piece in saleable condition. Otherwise close without restocking and reconcile separately. Closing preserves receipts and never sends money. Deploy the updated API before the admin page. No new migration beyond 0026 is needed.

## Adjust stock

Apply migration `0027_adjustment_reasons` before starting the new API. Historical movements retain their notes with a null reason_code. Downgrading removes the classification column.

In Admin → Inventory, staff with inventory.view and inventory.adjust can select **Adjust stock** for owned pieces. Choose the exact option or variant if present. A weight range shares one piece count. Review the selected counts and the product total, then confirm. Use the separate sale, cancellation and return actions for customer transactions.

POST `/v1/admin/inventory/adjustments` requires inventory.adjust and an Idempotency-Key. Include product_id, expected_stock (physical product total), kind, change (signed whole pieces) and reason_code. Include exactly one of gold_option_id or variant_id and expected_option_stock for products with independent counts. Do not send an option count for shared product stock.

| Action | kind | change | reason_code |
| --- | --- | --- | --- |
| Restock | receipt | Positive | received, purchased |
| Increase | correction | Positive | count_error, recovered |
| Decrease | correction | Negative | count_error, damaged, missing, stolen |

Every action also accepts other with a required explanation. The reason field accepts a note of up to 500 characters. When omitted the movement records the standard reason label. Keep personal and payment data out of notes.

The server locks the product and checks physical counts and active holds. A stale count returns 409 STOCK_CHANGED. Refresh the current inventory, review and submit a new request. After a timeout retry with the identical payload and key. A retry returns the original movement. Stock decreases trigger low-stock notifications on crossing down to five or fewer pieces and on reaching zero.

Product edits must keep existing counts for each option, including when the total stays the same. New options on an existing product start at zero. A stocked product cannot convert between shared and option stock. Reconcile physical counts in Inventory before retiring an option or changing stock structure. Never adjust actual stock solely to bypass a conversion check.

## Reconcile

Open **Inventory history** at `/admin/inventory/history`. The two views use independent permissions and date filters. Both are read-only and responses are private with no browser caching.

- With `inventory.view`, request `GET /v1/admin/inventory/movements?page=1&page_size=20&kind=receipt&q=0210-BR`. Optional exact filters include product_id, sale_id and kind. The search term matches current product names, product or variant SKUs, sale references, receipts and movement, product, sale or order IDs. Search treats punctuation literally. Dates date_from and date_to are inclusive Lagos calendar days and can be used independently.
- Each entry shows recorded product counts before and after the movement. The filtered totals pieces_in and pieces_out include all pages. Subtract pieces_out from pieces_in to reconcile net change. Opening counts and historical catalogue adjustments count. Balance payments, supplier transactions and closures without restocking can leave counts unchanged. Temporary reservations affect availability only.
- For a single product, reconcile a known opening count plus net change against the closing count. Include all movement types and use the product UUID to avoid grouping similar SKUs. Names, variant labels, gold ranges and staff names use current records. Historical entries retain their identifiers if a record disappears. Earlier catalogue edits may lack option-level detail.
- Channel collections default to the current month through today in Lagos. The report is independent of movement search and movement type. The website and external channels use different receipt verification rules.
- With `inventory.reports`, GET `/channels?date_from=2026-12-01&date_to=2026-12-31` for inclusive Lagos days. Count receipts by entry time. External gross collections include deposits, balances and later closed sales. Website totals use the first verified NGN payment on paid orders. Do not interpret these figures as profit, payout, refund balance or net revenue. Website checkout still requires full verified payment.
