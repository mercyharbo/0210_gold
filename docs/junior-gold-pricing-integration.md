# Gold pricing: owner and junior integration tasks

## Release boundary

Backend revision `0013_gold_pricing` follows `0012_catalog_content_skus`. Test/apply
it to an explicitly selected development target before integrating these fields.
This task does not apply a remote migration or activate new rates/charges. Existing
rates stay private supplier-basis values; existing products retain zero retail
additions and hidden breakdowns. Only 18k, 22k and 24k are initially enabled.

The backend accepts configuration labels 1k..24k. Enabling a label is an owner
decision about actual merchandise; it is not certification or proof of sourcing.
There is no live market feed, automatic FX conversion or unattended price update.
The earlier catalog handoff remains applicable. Keep variant inventory, supplier
availability, order acceptance/refunds, deposits and wallets outside this batch.

## Assignable tasks

| ID | Suggested owner | Task | Depends on | Acceptance |
| --- | --- | --- | --- | --- |
| G01 | Owner | Development migration, API smoke check, regenerate types | Backend ready | One migration head; matching development schema |
| G02 | Junior | Purity list/configuration controls | G01 | Disabled labels cannot be offered; in-use failures preserved |
| G03 | Owner + junior | Versioned manual-rate editor and private history | G02 | Revision conflicts, permissions and provenance handled |
| G04 | Junior | Product retail-addition fields and breakdown toggle | G03 | Zero defaults, omitted-field preservation, clear failures |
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

## G02/G03 — purity and manual rate operations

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

This is a sanitised example, not an actual price recommendation. Rate is positive
NGN per gram of the selected alloy. Do not apply karat/24 again. Basis is supplier
or selling; supplier is the default. Require an explicit owner-approved selling
basis before promising a customer rate breakdown. Source labels remain private.
Observation timestamps must include a timezone; more than five minutes in the
future is rejected. Manual rate freshness is informational; stale rates are not
automatically disabled in this checkpoint. Never label a manual value “live”.

Use the current RateData.revision on edits. Null expected_revision is only for a
purity with no current rate. On 409 GOLD_RATE_CHANGED, retain draft input, reload
and let the operator review/rebase it; do not silently retry with a newer revision.
An active product can prevent incompatible rate changes (409
ACTIVE_PRODUCT_RATE_CONFLICT). Disabled purity returns 422 GOLD_PURITY_DISABLED;
bad observation time returns 422 INVALID_RATE_TIME. Disabling an in-use purity
returns 409 PURITY_IN_USE. Show the actual server message and field errors.

History is private, paginated (maximum 100), newest time/ID first. It records set
and removed events; removed amounts are null. Imported events can lack actor and
observation time. There is no history edit/delete API. Do not show history publicly.

Owning UI: `components/admin/gold-rates.tsx` and its existing read hook. Remove
hardcoded purity lists from the new controls; public product forms can use the
safe public purity list without requesting private rates. Keep cost/rate metadata
out of analytics, URLs and public caches.

The compatibility PUT `/api/admin/gold-rates` still replaces ALL configured rates.
It now audits every replacement/removal and returns `Gold rates saved.` It retains
existing basis, uses `Manual bulk update` provenance, and cannot claim an observed
time. It has no optimistic revision precondition. Prefer the new individual PUT;
never submit only a visible page/subset through the bulk endpoint, which could
remove other unused rates. Active products protect required rates from removal.

## G04 — product pricing controls

Update `components/admin/products/product-pricing-fields.tsx`, the form sections,
`lib/validations/admin-product.ts` defaults/payload and `lib/catalog/duplicate.ts`.

| Product field | Unit/default | Meaning |
| --- | --- | --- |
| retail_addition_fixed | NGN/item, 0 | Fixed retail premium |
| retail_addition_per_gram | NGN/gram, 0 | Premium multiplied by selected grams |
| retail_addition_percent | 0..100, 2 decimal places, 0 | Markup on the gold component; not profit margin |
| show_gold_breakdown | false | Explicit customer-facing publication toggle |

Gold additions require gold-rate pricing. Legacy making_charge remains an
additional fixed component; option-priced products continue making_charge=0.
Do not reuse making_charge to hide delivery, percentage markup or browser totals.
If switching to configured fixed price, explicitly clear additions/toggle first.

New pricing fields omitted from PUT retain saved values. Send explicit zero/false
to clear. Never initialise them to zero after a failed/loading read and overwrite
saved values. Drafts can prepare an opt-in breakdown, but publication requires
selling-basis rates for every selected purity (422 SELLING_RATE_REQUIRED).

There is no automatic recommended markup. The private cost estimator supports
review; someone with permission must deliberately set and save product additions.
Check estimated contribution at the smallest and largest offered weights against
real acquisition/fulfilment costs; one illustrative order does not validate the
entire range. Retained additions during a fixed-price switch return
GOLD_ADDITIONS_REQUIRE_GOLD with inline is_gold_karat_priced feedback.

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
remain backend-owned. Agree whether delivery is built into the product addition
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
The product retail percentage is still a markup on gold, so entering 10 there is
not equivalent. Calculator defaults remain zero; an operator must supply actual
costs and explicitly set the contribution target before choosing product additions.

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
