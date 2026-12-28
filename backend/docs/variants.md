# B01 product variants

Apply Alembic through `0019_variants` before starting the API or payment workers. Existing products remain at variant_revision 0. Existing quotes, order lines, stock and gold options keep their previous meaning. There is no automatic conversion. Downgrade is blocked once variant data or movement history exists.

## Managing selections

Use the existing admin product POST and PUT APIs with the existing product permissions. Swagger includes a variants example for both operations. Only activate variant products after website clients can send the selection ID.

- Supply 1 to 100 rows with size, color or both. Each row uses the same dimensions. Only submitted combinations exist. Numeric sizes include half sizes such as 7.5. Use the product sizing guide for the sizing system.
- Each row has a positive whole-naira price and a nonnegative physical piece count. The API derives parent stock, minimum configured price, display type and available dimensions. The lowest currently purchasable price is display_price. A sold-out combination can retain its configured price.
- Optional image_ids select images in order from the same product gallery. Empty means inherit the gallery. Keep those images in the product's images when editing. The current admin order thumbnail prefers the selected gallery.
- The parent SKU remains unchanged. The first selection of 0210-RG-0001 receives 0210-RG-0001-01. Suffixes reflect creation order and expand beyond two digits. Use UUIDs for API selections. Names, prices and display ordering cannot reassign a SKU.
- Existing configured-price products must first be saved as drafts. Conversion requires zero stock and no live holds. Send expected_stock of zero and start each new combination at zero. Record later changes through Inventory. Use the existing gold option workflow for gold-rate products. A variant product cannot silently revert to shared stock.
- On a variant edit send the latest variant_revision, every retained ID, dimensions, stock, price and image_ids. Exclude response-only fields such as sku, available and available_stock. A stale revision returns 409 VARIANTS_CHANGED. Reload and reconcile changes before resubmitting. Website consumption, owned stock adjustments and product saves advance the revision.
- Retire a row by omitting it only after clearing stock and holds. Restore the same dimensions without an ID to recover the original ID and SKU. Archive the parent to preserve history. No individual combination can change its dimensions in place.

## Purchasing and stock

The product list, detail and suggestion APIs include variants. Joint size and colour filters must match one row. Use variant_id on the price preview to inspect that row. Cart and checkout lines use the following shape.

```json
{
  "product_id": "00000000-0000-4000-8000-000000000001",
  "variant_id": "00000000-0000-4000-8000-000000000002",
  "quantity": 1
}
```

The backend derives the selected dimensions. Any supplied dimensions must match. Exclude gold fields, prices and SKUs. Merge duplicate selections. A quote does not reserve stock. Placing an order rechecks availability and price and reserves each selection separately. Order snapshots preserve sku, variant_sku, variant_id, size, color and amounts. Cancellation and expiry release holds. Verified website payment consumes owned stock once.

Use item.variant_id on external sales and variant_id on adjustments. A deposit consumes the chosen owned pieces once. A physical return can restore only the current matching selection. An already retired selection must first be restored for restocking. Stock movements include the variant ID.

The parent sourcing mode applies to every row. Supplier availability follows the product flag. Supplier orders preserve the selected variant for acceptance and inspection without decrementing owned pieces. Gold weight ranges retain their existing shared stock. Independent stock per gold weight, mixed sourcing within one product and website integration are outside this implementation.

## Verification

Use the [local PostgreSQL runner](reliability.md) with tests/test_variants_db.py and tests/test_variant_contract.py. The supplier migration smoke check exercises upgrade, constraints and the downgrade guard. The database tests use isolated products and simulated Bachs events.
