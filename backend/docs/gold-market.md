# B02 • Reviewed gold market rates

Apply Alembic through `0020_gold_market`. Existing manual rates and order snapshots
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
   Existing product additions apply separately. Market rates can differ from the
   cost of acquiring a piece.
5. To accept a reference as the selling rate send one unchanged choice to
   `POST /v1/admin/gold-market/approve` with the usual authenticated mutation
   headers. Approval replaces the current rate for that purity, even a supplier
   basis. Previous values remain in private history. The source label links to
   the observation. Only products opted into public breakdowns show selling rates.
   Reload on 409. Review each purity separately.
6. Expiry is the earlier of gold observation +24 hours and FX observation +36 hours.
   Plan reviews before expiry, including weekends. An expired rate remains visible
   to staff but cannot price new purchases. If unavailable or unsuitable, save an
   independently checked rate via `PUT /v1/admin/gold-rates/{karat}` using its current
   revision. This clears expiry. Bulk replacement is blocked while any market
   rates remain. Disabling the flag stops refresh and approvals. Already approved
   rates retain their original cutoff until individually replaced.

## Verification

Use the isolated PostgreSQL runner with `tests/test_gold_market.py`. No provider
access is required for tests. Downgrade refuses to discard observations or active
expiry metadata. Deployed scheduling, attribution and business sign-off remain
launch checks. No customer request depends on a live provider call.
