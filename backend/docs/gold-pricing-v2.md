# Gold pricing checkpoint

Migration `0013_gold_pricing` adds explicit purity configuration, versioned manual
rates and zero-default product retail additions. The frontend assignment board,
API payloads and release prerequisites are in
[the gold-pricing handoff](../../docs/junior-gold-pricing-integration.md).

## Compatibility and privacy

- Existing 18k/22k/24k selections/rates remain enabled and numerically unchanged.
  Additional valid 1k..24k labels require explicit configuration; no claim of legal
  fineness, authenticity or supplier availability is inferred from configuration.
- Existing rates are imported with supplier basis and unknown observed time,
  retaining their values and creating private history. Nothing becomes a public
  selling rate automatically. New individual writes require source, checked time
  and an expected revision; full replacement remains a compatibility operation.
- Every application rate set/removal creates a history event. Events have no API
  update/delete operation. Global catalog-pricing transaction locks coordinate
  product publication, purity changes and rate writes. This still needs real
  multi-connection PostgreSQL verification; local tests are not capacity evidence.
- Customer breakdowns require both explicit product opt-in and approved selling
  basis. Private source labels and supplier values are never included in them.
- Retail fixed/per-gram/percentage fields default to zero; old clients omitting
  them retain saved values. Percentage is a markup on the gold component, not a
  contribution-margin promise. Owner must set real costs/prices deliberately.
- Decimal range selections allow three decimal places within the existing 1g to
  integer-maximum bounds. They reserve pieces from existing pools, not grams.
  Exact saved weights and all verified/idempotent payment rules remain intact.

## Authoritative calculation

For gold-rate products, `gold = selected grams × configured alloy NGN/gram`.
No second karat/24 conversion is applied to an alloy rate. Total before rounding
is gold plus legacy making charge (only legacy products), fixed retail addition,
gram-based addition and percentage of gold. Positive final prices round half-up
to whole NGN, consistently in Python and PostgreSQL expressions used for public
filters/sorting/recommendations. Public component amounts round to cents and a
rounding adjustment reconciles them with the authoritative whole-NGN total.

Checkout lines snapshot the approved public breakdown when present and an opaque
rate revision. Rate/configuration changes invalidate changed pending quotes.
Accepted created orders and replayed idempotent order requests retain saved totals.
No sourcing-price guarantee or supplier procurement state is implemented here.

The private cost estimator performs a separate hypothetical calculation from
supplied costs, fee assumptions and target contribution. It persists nothing and
cannot change prices or charge money. Cost-plus decisions should account for
receiving/customer shipping, fees and other business expenses; a target margin
cannot be chosen responsibly from an unknown supplier cost alone. Reference:
[Shopify pricing cost analysis](https://help.shopify.com/en/manual/products/details/product-pricing/determine-pricing).

After the owner requested a concrete starting recommendation, the proposed launch
trial is a 10% contribution target after all supplied order costs/fees, including a
contingency cost allowance. Actual costs must still be confirmed. This proposal
does not activate a product markup or establish profitability/customer acceptance.

## Endpoints

Public: GET `/v1/catalog/gold-purities` returns active labels only. Existing product
reads/price previews expose optional breakdowns without private rate metadata.

Private: GET `/v1/admin/gold-purities`, PUT `/v1/admin/gold-purities/{karat}`,
GET `/v1/admin/gold-rates`, PUT `/v1/admin/gold-rates/{karat}`,
GET `/v1/admin/gold-rate-history`, POST `/v1/admin/gold-pricing/estimate`.
Existing PUT `/v1/admin/gold-rates` remains full replacement with audited removals.
Read routes require gold_rates.view; mutations/estimation require gold_rates.update.
Cookie requests retain existing trusted-origin and CSRF protections. Schemas,
actual success messages and sanitized examples are generated through OpenAPI.

## Migration and limits

Apply through normal Alembic to an explicitly selected development target before
running the new ORM revision. No remote migration or paid service is activated by
the code change. Existing Render startup runs migrations on deployment; coordinate
the release and frontend forms. Downgrade blocks when new configuration/history
would be lost; a pristine unused schema supports downgrade.

Local PostgreSQL WASM tests execute the actual migration/production price SQL,
verify original rates/stock/history and zero/hidden defaults, valid constraints,
revision backfill and guarded downgrade. The first check caught an inferred FROM
clause problem after adding correlated product premiums; explicit GoldOption
selection fixed it, and PostgreSQL execution passed afterward.

Reproduce with existing isolated pytest tests and, optionally, the local PGlite
installation described in catalog-content.md:

```powershell
node tests/check_gold_pricing_migration.mjs
```

Still pending: market feed/provider approval and automatic ingestion, verified
business markup values/delivery allocation, rate expiry/refresh automation,
supplier-backed inventory/order operations, live migration/provider checks and
multi-connection concurrency/load evidence. Frontend code/types are deferred to
the owner/junior integration phase. No manual mark-paid or production payment
activation is introduced.
