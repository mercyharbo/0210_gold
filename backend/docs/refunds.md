# Declined order refunds

Migration `0015_order_refunds` follows `0014_supplier_acceptance`. It opens a requested case on each existing declined order and preserves original payment and inventory records. New declines open the case in the same transaction. Downgrade refuses to discard attempts, progressed cases or grants. Apply through the existing Alembic process on a reviewed target before running the new server.

## Provider contract

The [Bachs refund guide](https://docs.bachs.io/guides/refunds) lists one successful refund per NGN card charge and excludes NGN bank transfers from API refunds. The method eligibility table governs this integration even though the timing table mentions transfers. A partial refund could exhaust the allowance. This implementation requests the entire charge including delivery by omitting amount. It never issues a payout or collects bank details.

The pinned Python SDK has no refund resource. The adapter uses sandbox REST with the existing sandbox credentials and fixed host. Configure [payment read and refund read/write scopes](https://docs.bachs.io/authentication). Subscribe the existing signed webhook to refund.created, refund.paid and refund.failed. The [paid event](https://docs.bachs.io/guides/webhooks/events/refund-paid) omits currency. Each matching event triggers an authenticated refund read. Confirmed means Bachs reports funds sent. Customer bank posting can take longer.

## Staff operations

Use an authenticated verified administrator with orders.view and the new orders.manage_refunds permission, or a super administrator. Existing regular admins receive no new grants automatically. Cookie writes require trusted Origin and X-CSRF-Token. Bearer authentication is also supported. Use the UUID order ID in each path.

1. Find newly declined purchases with GET /v1/admin/orders?refund_status=requested. GET /v1/admin/refunds/{identifier} shows the amount, status and latest attempt identifiers. Customers and guests see status and refund_required on their existing protected order reads. Provider and retry IDs remain private.
2. POST /v1/admin/refunds/{identifier} with JSON `{}` checks the single verified charge and [payment eligibility](https://docs.bachs.io/api-reference/payments/object). Only matching paid, unfulfilled, declined orders qualify. NGN transfers enter the manual queue. If the payment lookup fails, the case remains open. An eligibility review with no attempt can be checked again by repeating this request.
3. Inspect GET /v1/admin/orders?refund_status=manual for transfer follow-up. Contact the customer and seek independent repayment evidence. This phase provides no manual completion action. The case stays open even after an unverified report of repayment.
4. For submitting, processing or review with an attempt, POST /v1/admin/refunds/{identifier}/reconcile with `{}` to check a known refund. After a lost response use `{"provider_id":"rfnd_example"}` from Bachs. Match the saved UUID reference first. If no provider ID is available, investigate with Bachs. The system never automatically repeats an uncertain POST, even after the provider idempotency window. A definitive error without a verifiable refund record also stays under review.
5. After a verified failed refund, inspect the cause. To retry, submit the failed local attempt UUID as `retry_of`. Identical retries return current state once a new attempt exists. The order row lock serializes creation. Each attempt has a unique sequence, reference and provider idempotency key. Late events for older attempts cannot overwrite the current result.
6. Only matching success evidence with the full NGN requested and returned amounts and merchant fee responsibility clears refund_required. Different settlement currency, ambiguous charges or inconsistent evidence require review. Original payment history stays intact. Gross payments remain gross in existing reports. No automatic restocking, credits, replacements or partial refunds are included.

A successful HTTP response reports case state. Check data.status before communicating an outcome. Payment audit records capture transitions and the administrator or signed webhook event. Account customers get an in-app confirmation once. Guest email delivery remains separate.

## Verification before activation

Run the isolated pytest suite and node tests/check_supplier_migration.mjs from backend. The migration check uses the existing local PGlite fixture. Exercise an eligible NGN sandbox card, unsupported transfer, failed attempt and lost-response reconciliation against the configured account before release. Confirm the stored charge ID resolves to the same payment ID, the actual settlement currency, the merchant fee setting and the signed webhook round trip. A mismatch leaves the case open. No production credentials are accepted.
