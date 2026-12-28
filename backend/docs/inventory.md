# External sales and inventory

Apply Alembic through `0017_external_sales` before starting the updated API or payment workers. No new configuration or paid services. The migration creates empty tables and grants no access. Existing counts remain the opening position. Downgrade refuses to discard activity or inventory permissions.

Use the existing staff login and permission controls. Grant `inventory.view` for history, plus only the actions required below. History includes amounts and staff identifiers. Existing product editors retain their catalogue editing rights. Keep this in mind when assigning stock responsibilities.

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

1. With `inventory.record_sales`, POST `/sales` once per published selection after receiving funds. Use an opaque sale reference linked to your private records, the correct channel, current sourcing, quantity, agreed NGN unit price and actual first receipt. For multiple selections use distinct sale and receipt allocations whose amounts sum to the money received. Gold ranges require the agreed grams. The catalogue must support the selection and have valid pricing. The negotiated amount applies only to this sale.
2. A deposit removes all committed owned pieces from sellable stock immediately. Physically separate them and exclude them from subsequent stock counts. Active website holds cannot be consumed by staff. Supplier sales never change owned counts. Record sales promptly since the API cannot see unreported sales.
3. GET `/sales?status=deposit` or filter by reference. POST `/sales/{identifier}/collections` with a fresh receipt and amount for each later payment. Only release the goods once the balance reaches zero. Completed means fully collected, with no delivery tracking implied.
4. POST `/sales/{identifier}/close` to cancel an open deposit or return a completed sale in full. Confirm restock only after checking that every owned piece is saleable and still matches the current option. If sourcing or options have changed, close without restocking and reconcile separately. Keep independent evidence of any repayment. Closing a sale neither issues nor verifies refunds.

## Reconcile

- GET `/movements` with product_id or sale_id for recorded activity. Aggregate catalogue count changes and verified website consumption appear here too. Catalogue changes with unchanged total pieces do not describe redistribution between options. Products linked to external sales must be archived.
- With `inventory.adjust`, POST `/adjustments` for positive receipts or signed corrections with a reason. Use the current option ID for gold options. Review counts before retrying a conflict. For existing fixed-count product replacements, send the last read stock as expected_stock when changing it. Refresh on STOCK_CHANGED. Low-stock notifications fire on crossing down to five or fewer pieces and on reaching zero.
- With `inventory.reports`, GET `/channels?date_from=2026-12-01&date_to=2026-12-31` for inclusive Lagos days. Count receipts by entry time. External gross collections include deposits, balances and later closed sales. Website totals use the first verified NGN payment on paid orders. Do not interpret these figures as profit, payout, refund balance or net revenue. Website checkout still requires full verified payment.
