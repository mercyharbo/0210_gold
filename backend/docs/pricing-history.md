# F11 pricing history

## Deployment

Follow the [F09 migration checklist](dual-gold-rates.md) first. Back up the intended target, pause writers, and apply Alembic through 0024_rate_history after 0023_dual_gold_rates. Deploy the API before the website and refresh existing admin sessions. Older clients may have previously cached supplier data. Check both staff and super admin views. No change to price formulas, market enablement or scheduling is required.

The migration adds nullable event fields and an index on karat, basis, recorded time and ID. It leaves earlier versions intact. Downgrade refuses to discard saved decision details. Unknown legacy methods remain unknown. A prior label is insufficient evidence that a particular rate was imported or approved by a particular method.

## Private API

GET /v1/admin/gold-rate-history requires gold_rates.view or super_admin. It returns the newest records first, with ID as the tiebreaker. The browser uses /api/admin/gold-rate-history. There are no edit, restore or delete actions.

- Use karat (1k through 24k), basis (selling or supplier), method, actor_id, date_from, date_to, page and page_size. The default page is 1 and size is 24, maximum 100. Dates use YYYY-MM-DD and include both end days in Lagos. Invalid ranges return 422 INVALID_HISTORY_DATES.
- Methods are manual, supplier_markup, market_markup, custom, imported, removed and unknown. The market filter groups structured approvals. Removed prices have no new value. Old events without an explicit classification do not contribute to market approval counts.
- Summary counts use all matching events. The actor list covers all administrators with visible records, independent of page and filters. It uses the latest visible snapshot for the selector. Individual events keep the name saved at the time. An older ID may have no recorded name.
- The previous value is the immediately preceding event in the same karat and basis, regardless of filters and pagination. A removal breaks the chain. Changes are signed NGN per gram and percentage of the previous value, rounded half up to two decimal places. Missing comparisons are null.
- Manual changes and F10 approvals store the administrator name on the version written with the new rate. Market decisions also retain method, market reference, available supplier cost, applicable markup and expiry. Gross spread is the recorded selling rate less recorded supplier cost before other expenses. No live price lookup is used to fill historical details.

## Permissions

Pricing staff see selling prices, recorded administrators, dates and generic market approvals. Source labels, supplier events, specific approval methods, calculation inputs, gross spreads and supplier totals are private to super admins. Private filters return 403. A supplier-only actor does not appear in a staff selector.

GET /v1/admin/gold-rates applies the same restriction. Staff with gold_rates.update may still update selling rates and manage purities. PUT /v1/admin/gold-rates/{karat} rejects supplier writes from non-owners before inspecting the existing revision. The F10 approval flow remains super-admin only.
