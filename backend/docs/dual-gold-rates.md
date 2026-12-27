# F09 gold pricing and rollout

## Pricing rule

Staff set a final NGN selling rate per gram for each alloy, including workmanship, overhead and profit once. A supplier entry is private cost information. It never creates, replaces or backs up a selling rate. No margin percentage is activated. Follow [F10 market review](gold-market.md) for the proposed selling rate and 48-hour approval window. A manual override removes that expiry.

Multiply the selected weight by the valid selling rate once. Round the final price half-up to whole NGN. For example, 2.125 g at NGN 150,000/g costs NGN 318,750 regardless of supplier cost. Never apply purity again. Disabled, missing and expired selling rates cannot price purchases. A product can still have other priced options.

Product writes require zero for making_charge, retail_addition_fixed, retail_addition_per_gram and retail_addition_percent. Explicitly clear old draft charges after review. Breakdown visibility stays optional. New breakdowns report zero extra charges. Preserve the actual amounts in historical order snapshots.

## Admin workflow

The private /admin/gold-pricing page reads GET /v1/admin/gold-purities and /v1/admin/gold-rates with gold_rates.view. Only super admins can read or write supplier costs and see private sources. See [F11 access rules](pricing-history.md). Super admins may receive two records per karat. Filter by both karat and basis. Disabled and expired records stay visible. The admin form displays Lagos time and submits an explicit +01:00 offset.

With gold_rates.update, PUT /v1/admin/gold-purities/{karat} with is_active. Active use blocks disabling. PUT /v1/admin/gold-rates/{karat} with basis (supplier or selling), positive decimal rate, source_label, observed_at and the current revision for this pair in expected_revision (null for creation). Cookie writes require trusted origin and CSRF. Concurrent replacements return 409 GOLD_RATE_CHANGED. Refresh and compare before resubmitting. The former bulk PUT returns 409 BULK_RATES_DISABLED for valid legacy requests.

## Deployment sequence

1. Back up the target and rehearse on a copy. At revision 0022 run the [read-only preflight](check-0023.sql) on the intended target to list active gold products with nonzero charges or supplier-only rates. Confirm the target before any catalogue changes. Do not stamp the migration, reclassify supplier costs, or bypass the guard. Record intended final prices. Unpublish impacted products with the old version after owner review. The migration refuses unresolved active records.
2. Stop old application workers and writers. Run Alembic upgrade through 0023_dual_gold_rates against the confirmed direct connection. Do not mix old and new workers. This changes the primary key to (karat, basis) and assigns missing revision IDs. Existing classifications, history and orders remain intact.
3. Start the new backend before the website. Confirm both reads, review enabled purities, enter approved selling rates and explicitly clear obsolete draft charges. Verify prices, filters and checkout quotes before republishing. Confirm supplier-only edits leave customer prices and selling revisions unchanged.
4. Downgrade refuses paired rows. Preserve both sets of values and history before considering rollback. Prefer restoring a verified backup under maintenance with reconciliation of later writes.
