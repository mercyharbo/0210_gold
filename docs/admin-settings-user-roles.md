# Admin Settings and User roles — developer handoff

**Start with Settings.** General and Delivery can use the existing API. Gold rates is connected. User roles is a local preview and needs backend work before integration.

[Swagger UI](https://zero210-gold.onrender.com/docs) · [ReDoc](https://zero210-gold.onrender.com/redoc) · [OpenAPI JSON](https://zero210-gold.onrender.com/openapi.json) · [Local Swagger](http://127.0.0.1:8000/docs)

## 1. Available endpoints

Click the method to open its Swagger operation. Use the browser paths below in Next.js. The proxy maps `/api/` to FastAPI’s `/v1/`. GET requests have no body.

| Swagger | Browser path | Use |
|---|---|---|
| [GET](https://zero210-gold.onrender.com/docs#/identity/checkAdminAccess) | `/api/admin/auth-check` | `useAdminCheck(true)` returns the current admin profile and role. It does not list users or permissions. |
| [GET](https://zero210-gold.onrender.com/docs#/catalog%20settings/getStorefrontSettings) | `/api/catalog/settings` | [Read settings](https://zero210-gold.onrender.com/v1/catalog/settings) with `useCatalogSettings()`. Public data only. |
| [PUT](https://zero210-gold.onrender.com/docs#/catalog%20settings/replaceStoreSettings) | `/api/admin/settings` | Replace the complete settings object. |
| [GET](https://zero210-gold.onrender.com/docs#/catalog%20settings/getGoldRates) | `/api/admin/gold-rates` | [Read rates](https://zero210-gold.onrender.com/v1/admin/gold-rates) with `useAdminGoldRates()`. Returns an array of `karat`, `rate` and `updated_at`. |
| [PUT](https://zero210-gold.onrender.com/docs#/catalog%20settings/replaceGoldRates) | `/api/admin/gold-rates` | Replace all configured rates. Already wired. |
| [GET](https://zero210-gold.onrender.com/docs#/authentication/getAuthCsrf) | `/api/auth/csrf` | Handled automatically by `useApiRequest` for writes. |

Use a verified `admin` or `super_admin` account. Send JSON via [useApiRequest](../hooks/use-api-request.ts) in the form. It handles cookies, CSRF and the API prefix. Test writes locally.

## 2. Settings

Open [SettingsForm](../components/admin/settings/settings-form.tsx). Replace the inline defaults with the GET response’s `data`. Disable saving until it loads.

**Always send all 11 fields.** Merge only the submitted tab’s edits into the latest settings. Omitted fields revert to defaults. Never send the response envelope or the other tab’s unsaved edits.

| Tab | Form fields → API fields |
|---|---|
| General | `name → store_name`, `email → support_email`, `phone → support_phone`, `address → store_address`, `hours → business_hours` |
| Delivery | `fee → local_shipping_fee`, `threshold → free_shipping_threshold` |
| Preserve from GET | `primary_currency`, `gbp_rate`, `usd_rate`, `uk_shipping_rate_per_kg` |

Example body for `execute('put', '/admin/settings', payload)`

```json
{
  "store_name": "0210 Gold",
  "support_email": "support@example.com",
  "support_phone": "",
  "store_address": "",
  "business_hours": "Monday to Friday, 9 am to 5 pm",
  "primary_currency": "NGN",
  "gbp_rate": "0.00",
  "usd_rate": "0.00",
  "local_shipping_fee": "5000.00",
  "uk_shipping_rate_per_kg": "0.00",
  "free_shipping_threshold": "100000.00"
}
```

Use a non-empty store name and a valid or blank email. [Field limits](../backend/app/schemas/catalog_settings.py). Send non-negative naira amounts with up to two decimal places. A zero threshold disables free delivery.

After success, reset only that tab and refresh `/api/catalog/settings`. Use “Settings saved.” if the successful response message is missing.

### Gold rates

Keep the [existing form](../components/admin/gold-rates.tsx). Example body for `execute('put', '/admin/gold-rates', payload)`

```json
{"rates":{"18k":"133700.00","22k":"163400.00","24k":"178300.00"}}
```

Rates must be positive NGN per gram. Omitting a karat removes it. A change that breaks active pricing returns 409. Keep the current catalog refresh.

## 3. User roles — proposed API only

[User roles](../components/admin/user-roles/user-roles.tsx) has no deployed management endpoints. **Do not call these routes yet.** Confirm the proposed access rules with the owner, then implement and test FastAPI first. Add the Swagger links here once published.

| Proposed FastAPI route | Request | Expected `data` |
|---|---|---|
| `GET /v1/admin/access` | No body | Current account’s `role` and effective `permissions` |
| `GET /v1/admin/users` | Optional `q` (name/email), `role`, `page=1`, `page_size=24`. Omit role for All roles. | `{items, total, page, page_size}`. Each item contains `id, name, email, role, permissions`. |
| `PUT /v1/admin/users/{id}/access` | URL-encode the existing profile ID. Send the full role and permission set below. | Updated user with effective permissions |

**Add admin** — Find an existing verified account by email, confirm the exact match and use its ID for the PUT. Show name and email as read-only after selection. If no match exists, stop. No account creation, invitations or password changes.

**Edit** — Prefill from the selected row. Use the same PUT. Example for an admin who can view and fulfil orders

```json
{"role":"admin","permissions":["orders.view","orders.manage_delivery"]}
```

To remove admin access, send `{"role":"customer","permissions":[]}`. Keep the account and its orders. The proposed access policy allows only a super admin to list users and change access. Protect self and super-admin accounts from edits. Show super admins as full access and customers as storefront only.

### Permission values

Map the [checkbox labels](../components/admin/user-roles/permission-fields.tsx) to these proposed strings. Combine the module and action with a dot, for example `products.edit`.

| Module | Actions |
|---|---|
| `dashboard` | `view` |
| `products`, `categories`, `hero_banners` | `view`, `create`, `edit`, `delete` |
| `orders` | `view`, `manage_delivery`, `reconcile_payments` |
| `customers` | `view`, `view_order_history` |
| `reviews` | `view`, `approve`, `reject` |
| `gold_rates`, `settings` | `view`, `update` |

Enforce every permission in FastAPI, including bulk actions and uploads. Reject unknown keys. Require `view` for module actions. Keep payment verification with Bachs.

## 4. Checklist

- Document and test the new FastAPI routes before wiring [admin read hooks](../hooks/use-admin-endpoint.ts). Regenerate types with `npm run api:types` against local FastAPI on port 8000.
- Use `data` and `message` on success. Show `error.message` and inline `error.fieldErrors` on failure. Preserve drafts. Refresh affected reads after successful writes.
- Test both settings tabs, gold-rate conflicts, user search, filters, promotion, revocation and denied direct API calls. Remove preview labels only after persistence works.
