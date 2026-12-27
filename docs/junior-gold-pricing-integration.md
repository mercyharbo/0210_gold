# Gold pricing: owner and junior integration tasks

## Release boundary

Follow [F09](../backend/docs/dual-gold-rates.md) for deployment, rate management and the all-inclusive selling rule. The earlier task IDs below are historical.

## Assignable tasks

| ID | Suggested owner | Task | Depends on | Acceptance |
| --- | --- | --- | --- | --- |
| G01 | Owner | Development migration, API smoke check, regenerate types | Backend ready | One migration head; matching development schema |
| G02 | Junior | Purity list/configuration controls | G01 | Disabled labels cannot be offered; in-use failures preserved |
| G03 | Owner + junior | Versioned manual-rate editor and private history | G02 | Revision conflicts, permissions and provenance handled |
| G04 | Junior | Breakdown toggle and legacy charge review | G03 | Require zero product charges |
| G05 | Junior | Fractional range selection and exact decimal requests | G01 | Preview/cart agree for 2.125g; piece stock unchanged |
| G06 | Junior | Public selling-rate breakdown and saved order lines | G04, G05 | Uses server values; no supplier-data leakage |
| G07 | Owner | Private cost-estimate screen and business pricing review | G01 | Actual inputs checked; no invented margin activated |
| G08 | Owner + junior | Integration/accessibility/SEO/analytics review | All | Existing gold checkout and permissions regressions pass |

## G01 — shared contracts and requests

- Run the migrated local API; regenerate `types/api-schema.d.ts` with `pnpm api:types`.
  Use generated schemas and update `types/catalog.ts` aliases. Do not hand-edit
  generated types or create conflicting API contracts. Generation is deferred to
  this integration phase; frontend files were not changed by the backend work.
- Admin GETs belong in `hooks/use-admin-endpoint.ts`, public reads in
  `hooks/use-catalog-endpoint.ts`, all through `useApiRead` and shared apiFetcher.
- Mutation-owning forms import `useApiRequest` directly; retain method/path/payload
  in their handlers. Existing execute paths use `/admin/...`; transport supplies
  same-origin `/api`. No custom fetchers, CSRF setup or proxy allowlists.
- SWR owns fetched rates/purities/history and loading/errors. RHF owns drafts;
  focused Zustand stores own only shared UI controls through stores/hooks.
  Clear user-scoped caches/state on logout or role/account changes.

## G02 through G04

F09 covers purity configuration and rate editing. The private history screen belongs to F11. See [rate and purity contracts](../backend/docs/dual-gold-rates.md). The only product control for rate-based prices beyond option selection is breakdown visibility. Never apply a product premium.

| Browser request | Data/message | Required permission |
| --- | --- | --- |
| GET `/api/catalog/gold-purities` | Active PurityData[] / Gold purities loaded. | Public |
| GET `/api/admin/gold-purities` | All configured PurityData[] / Gold purities loaded. | gold_rates.view |
| PUT `/api/admin/gold-purities/{karat}` | `{is_active: boolean}` → PurityData / Gold purity saved. | gold_rates.update |
| GET `/api/admin/gold-rates` | RateData[] / Gold rates loaded. | gold_rates.view |
| PUT `/api/admin/gold-rates/{karat}` | ManualRateBody → RateData / Gold rate saved. | gold_rates.update |
| GET `/api/admin/gold-rate-history?karat=18k&page=1&page_size=24` | RateHistoryPage / Gold rate history loaded. | gold_rates.view |

Super admins retain implicit permissions; other admins need the listed grants.
Cookie writes need trusted Origin/CSRF, centrally managed by useApiRequest.

ManualRateBody fields:

```json
{
  "rate": "140000.00",
  "basis": "selling",
  "source_label": "Owner-approved selling rate",
  "observed_at": "2026-12-17T09:00:00Z",
  "expected_revision": "00000000-0000-4000-8000-000000000001"
}
```

An active product can prevent incompatible rate changes (409
ACTIVE_PRODUCT_RATE_CONFLICT). Disabled purity returns 422 GOLD_PURITY_DISABLED;
bad observation time returns 422 INVALID_RATE_TIME. Disabling an in-use purity
returns 409 PURITY_IN_USE. Show the actual server message and field errors.

History is private, paginated (maximum 100), newest time/ID first. It records set
and removed events; removed amounts are null. Imported events can lack actor and
observation time. There is no history edit/delete API. Do not show history publicly.

## G05 — fractional range weights

The range minimum remains 1g and the configured maximum remains an integer.
Selected weights now accept up to 3 decimal places, e.g. `2.125`. Cart quantity
continues to count pieces; different selected weights share the existing pool.
Existing saved exact-weight options keep their own weights and reject a supplied
range weight. No new stock mode or supplier promise is introduced.

Update `lib/catalog/weight-selection.ts`,
`components/catalog/product-weight-range.tsx`, `product-detail.tsx`, purchase
payload helpers and `hooks/use-catalog-endpoint.ts`. Keep input as an exact decimal
string; use decimal input mode and validation for [1, maximum], up to 3 decimals.
Remove whole-number-only validation and unnecessary Number(weight) conversion.
Preview query and cart payload should use the same exact string. Guard invalid,
empty, out-of-range, non-finite and overprecision values before requesting.
Preserve existing gold_option_id, expected_stock and duplicate-line protections.

## G06 — public breakdowns and historical lines

PriceData.breakdown is null unless the product opts in AND the selected rate is
approved selling basis. Render it only when nonnull. Do not infer it by dividing
the product price or fetching private rates. The returned fields are:

- karat, weight_grams, selling_rate_per_gram, optional rate_revision/observed time;
- gold_amount, making_charge, retail_fixed, retail_per_gram_amount,
  retail_percentage_amount, rounding_adjustment and authoritative total in NGN.

Amounts are decimal strings; total is whole NGN. Display the supplied components
and rounding adjustment so they sum to total. Do not apply percentage/karat
adjustments again. PriceData.amount remains authoritative for purchasing.
Per-unit breakdown.total excludes order-level shipping; checkout delivery/total
remain backend-owned. Agree whether delivery is built into the selling rate
or charged separately in store settings so it is not counted twice.

New cart/checkout/order lines can contain price_breakdown and an opaque
pricing_rate_revision. Historical lines may omit them. Use the saved order-line
values; never reconstruct a purchase from today's rates. Changed pending quotes
need renewed review; created orders retain their accepted snapshots and totals.
No new purchase-confirmation, acceptance or refund UI belongs in this task.

## G07 — private cost estimator

POST `/api/admin/gold-pricing/estimate` requires gold_rates.update and cookie CSRF.
It writes nothing and contacts no provider. Inputs are private hypothetical NGN
costs: supplier_cost, procurement_transport, packaging, customer_delivery,
other_order_costs, contingency, payment_fee_fixed, payment_fee_percent and
target_contribution_percent. All optional costs/percentages default to zero.

Enter actual costs and fee assumptions. Percentages must total less than 100.
The target contribution is after supplied order costs/fees, before any unspecified
overheads/taxes. It is not guaranteed net profit. Formula:
`(order costs + fixed payment fee) / (1 - payment fee fraction - target contribution fraction)`.
The proposed whole-NGN total rounds up and accounts for rounded fee effects.
Example 15% targets are illustrations, not configured recommendations.

Use useApiRequest directly in the owning RHF calculator form. Do not auto-save a
calculated total into a product/rate or send costs to analytics. Show the server
message: `Cost estimate calculated. Review actual costs before setting prices.`
No pay-on-delivery, instalment, wallet, rate-feed or payment action is involved.

### Proposed launch target for owner review

The suggested starting target is 10% contribution after all supplied order costs
and payment fees. Include a realistic contingency allowance in those costs. This
is a proposed trial, not an industry benchmark, guaranteed net profit or approval
to change live prices. Compare actual costs and customer response before applying
it across the catalog. With illustrative costs of NGN 550,000 and a 2% fee, a 10%
target yields NGN 625,000 selling total, NGN 12,500 fees and NGN 62,500 contribution.
Product charges must remain zero. Calculator defaults remain zero; an operator must supply actual
costs and explicitly set the contribution target before approving an all-inclusive selling rate.

## G08 — completion checks

- Regenerated types, explicit null handling, decimal-string validation, focused
  request/response/error tests, TypeScript, changed-file lint and production build.
- Permission denial, stale revisions, future timestamps, disabled/in-use purities,
  failed saves retaining drafts, successful writes followed by failed refreshes,
  shared rate changes and cross-cache revalidation (catalog/products/quotes).
- Confirm supplier source labels/costs never reach public UI, analytics or markup.
  Confirm public totals, SQL filtering/sorting, preview and cart agree with server.
- Preserve full-payment-only launch, verified Bachs confirmation, CSRF, backend
  totals, piece reservations and existing order-history behaviour.
- Owner checks mobile/keyboard/focus/zoom, readable breakdowns and decimal input.
  Follow AGENTS.md spacing/theme/type rules and keep feature files below 200 lines.
- Review metadata/structured data against real visible amounts; preserve existing
  prelaunch indexing gates and consent-aware analytics. No parallel tags/events.

Automatic market-data intake, supplier cost confirmation, rate expiry automation,
multi-connection PostgreSQL/load checks and remote migration/deployment remain
pending. No external feed provider or paid service is configured by this batch.
