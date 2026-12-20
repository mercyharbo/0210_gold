# Supplier procurement and inspection

Apply migration `0016_procurement` after `0015_order_refunds` using the existing Alembic deployment process. Deploy the server and migration together. Before deploying, pause order decisions and dispatch until the new server is running so older instances cannot bypass the new checks.

Acceptance opens a pending workflow when any saved order line uses supplier sourcing. Migration brings accepted, unfulfilled or processing supplier orders into this queue without guessing which steps staff already completed. Shipped, delivered, declined and owned-only orders retain their prior flow. Backfill uses purchase snapshots. Downgrade refuses to remove active state, events or procurement grants.

## Staff access

A super administrator can grant orders.view and orders.manage_procurement to selected administrators. No automatic grants are added. General order administrators see procurement_status and can filter GET /v1/admin/orders?procurement_status=pending or on_hold. Only procurement managers and super administrators can read the evidence or record milestones. Customer and guest responses omit procurement information. Customer dispatch still requires orders.manage_delivery.

Use GET /v1/admin/procurement/{identifier} with the order UUID for supplier lines, current status and dated staff records. Send each milestone to POST on the same path as JSON with a new Idempotency-Key (8–128 letters, digits, periods, underscores, colons or hyphens). Retry uncertain writes with the same key and payload. Replays return the current state. A changed payload conflicts. Use a bearer token or backend session. Cookie writes also need trusted Origin and X-CSRF-Token.

## One supplier shipment per order

1. Record ordered with supplier_reference.
2. Record supplier_paid with payment_reference, positive amount and three-letter currency. This is staff evidence of an external payment. The server makes no transfer and leaves Bachs payment verification and customer totals unchanged.
3. Record in_transit with shipment_reference for the inbound shipment to Nigeria.
4. Record received with receipt_reference after physical receipt.
5. Record inspect with each supplier line's original zero-based position, one observation per piece and a private note describing how staff checked it. The server compares staff observations with the saved order. It cannot authenticate gold or verify a scale reading independently.
6. Record packaged with package_reference once inspection passes. For mixed orders pack the owned pieces together with the supplier pieces. Use the separate customer delivery workflow to move from processing to shipped with outbound carrier and tracking, then delivered.

Example inspection for two pieces on the second order line

```json
{
  "action": "inspect",
  "note": "Checked each design, weight and purity on receipt.",
  "lines": [{
    "position": 1,
    "pieces": [
      {"design_matches": true, "karat": "18k", "weight_grams": "2.125"},
      {"design_matches": true, "karat": "18k", "weight_grams": "2.125"}
    ]
  }]
}
```

For non-gold pieces omit weight and karat when absent from the snapshot. An empty pieces array records a missing line. A missing, duplicate or unrelated position is a validation error. A quantity mismatch, failed design check, wrong purity or any per-piece weight difference produces a saved on_hold result with HTTP 200. Weights must match exactly to the supported precision of 0.001 g. No tolerance or repricing is assumed. Legacy gold with no recorded weight stays on hold for investigation.

After correcting a discrepancy, submit a fresh complete inspection with a new key and note. Previous observations remain in history. Pending, held and unpackaged supplier orders block both individual and bulk dispatch. No partial dispatch, split supplier shipments, post-acceptance cancellation, automatic refund, stock adjustment or supplier messaging is performed.

The OpenAPI schema includes examples for every action. Run the isolated backend suite and node tests/check_supplier_migration.mjs from backend for local verification. Real database contention and deployed behavior still need verification.
