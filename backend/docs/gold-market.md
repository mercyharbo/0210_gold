# B02 • Reviewed gold market rates

Apply Alembic through [0023 dual gold rates](dual-gold-rates.md). Existing manual rates and order snapshots
stay unchanged. Keep `GOLD_MARKET_ENABLED=false` (default) until the owner approves
both sources, display attribution, freshness limits and a review schedule.

## Operation

1. Verify access to [Gold API](https://gold-api.com/faqs) and
   [ExchangeRate-API](https://www.exchangerate-api.com/docs/free) from the intended host.
   Display the required link [Rates By Exchange Rate API](https://www.exchangerate-api.com)
   wherever conversions are used before activation. Keep raw FX data private.
2. Set `GOLD_MARKET_ENABLED=true` on both the API and scheduled process.
   From the backend directory run `python -m app.modules.pricing.refresh_market`
   using the backend environment. Schedule one instance every six hours on an
   existing trusted runner. No scheduler is installed by this change. A sleeping
   free host may miss runs. Monitor exit status and the latest review expiry.
3. The command fetches [spot USD per troy ounce](https://api.gold-api.com/price/XAU)
   and [daily NGN per USD](https://open.er-api.com/v6/latest/USD) outside the
   database transaction. It stores a private observation only. Repeating a sample
   does not extend its lifetime. Failed requests, conflicting timestamps, regressions,
   malformed and stale inputs leave existing rates untouched. Retry on the next run.
4. A verified super admin uses `GET /v1/admin/gold-market`. Compare references
   against the actual supplier quote and all costs, including payment, packaging
   and delivery. The calculation uses USD per troy ounce × NGN per USD ÷ 31.1034768
   × karat ÷ 24, rounded half up to kobo per alloy gram. It includes no margin.
   F09 product charges stay zero. A market price may differ from actual supplier cost.
5. The private owner page at /admin/gold-pricing/market-rates uses the latest saved observation.
   Refreshing the page does not contact providers. MARKET_DISABLED, MARKET_UNAVAILABLE and
   MARKET_EXPIRED distinguish disabled, missing and stale data. Observation expiry remains
   the earlier of gold time +24h and FX time +36h. Only fresh observations allow new approvals.
6. POST /v1/admin/gold-market/preview with observation_id, karat, expected_revision and
   supplier_revision (use explicit null when absent). Choose basis supplier or market
   with markup_percent, or custom with custom_rate only. GOLD_MARKET_MARKUP_PERCENT defaults
   to 15 (greater than zero through 100, two decimal places). This is a suggested markup on cost.
   A supplier quote has no automatic expiry when entered manually. Check its timestamp and
   reconfirm with the supplier. Without a cost there is no automatic fallback.
7. The backend rounds half up to kobo per gram. No preview changes a price. Review change
   and gross spread before expenses. Warnings cover absent cost, nonpositive spread,
   matching the raw reference, and changes of at least 10 percent. POST /v1/admin/gold-market/approve
   with the preview proposal plus confirmed_rate and acknowledge_warnings when applicable.
   Cookie requests require trusted Origin and CSRF. Changed observations or revisions require
   fresh review. Approval locks pricing, recalculates and records only the selling rate.
8. Newly approved selling rates remain usable for 48 hours from approval, with an admin
   warning after 24 hours. A provider failure never extends the window. Prior expiries and
   existing orders remain unchanged. A deliberate manual F09 override removes expiry.
   Turning off the flag stops reviews, refresh and approvals. No scheduler, price or
   external integration is activated by deploying this change.

## Verification

Use the isolated PostgreSQL runner with `tests/test_gold_market.py`. No provider
access is required for tests. Downgrade refuses to discard observations or active
expiry metadata. Deployed scheduling, attribution and business sign-off remain
launch checks. No customer request depends on a live provider call.
