# Admin Settings and User roles — developer handoff

**Integrated 13 December 2026.** General and Delivery save through the existing settings API. Gold rates is unchanged. User roles uses the new access API, and FastAPI now enforces a permission on every admin route.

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
| [GET](https://zero210-gold.onrender.com/docs#/admin%20access/getAdminAccess) | `/api/admin/access` | `useAdminAccess()`: the caller's `id`, `role` and effective `permissions`. Any admin. |
| [GET](https://zero210-gold.onrender.com/docs#/admin%20access/listAdminUsers) | `/api/admin/users` | `useAdminUsers(query)`: `q`, `role`, `page`, `page_size=24`. Super admin only. |
| [PUT](https://zero210-gold.onrender.com/docs#/admin%20access/replaceUserAccess) | `/api/admin/users/{id}/access` | Replace a user's role and permissions. Super admin only. |
| [GET](https://zero210-gold.onrender.com/docs#/authentication/getAuthCsrf) | `/api/auth/csrf` | Handled automatically by `useApiRequest` for writes. |

Use a verified `admin` or `super_admin` account. Send JSON via [useApiRequest](../hooks/use-api-request.ts) in the form. It handles cookies, CSRF and the API prefix. Test writes locally.

## 2. Settings

| File | Responsibility |
|---|---|
| [settings-section.tsx](../components/admin/settings/settings-section.tsx) | `useCatalogSettings()` read: skeleton, error with retry, stale-data note. Renders the form only after data loads. |
| [settings-form.tsx](../components/admin/settings/settings-form.tsx) | Form state, `execute('put', '/admin/settings', payload)`, field-error mapping, toasts and refresh. |
| [settings-fields.tsx](../components/admin/settings/settings-fields.tsx) | Unchanged layout; inputs use API field names. |
| [admin-settings.ts](../lib/validations/admin-settings.ts) | Response schema, per-tab rules (backend limits), `pickStoreSettings`, `sectionValues`. |

**Payload.** Every save sends all 11 fields: `pickStoreSettings(latest)` merged with the submitted tab's values. `latest` is the current SWR value, not the values from when the form opened, so `primary_currency`, `gbp_rate`, `usd_rate`, `uk_shipping_rate_per_kg` and the other tab's saved values are preserved. Each tab is a separate form, so the other tab's unsaved edits are never sent.

After success the tab resets to the saved values, the server message (“Settings saved.”, added to the endpoint) is toasted and `/api/catalog/settings` is replaced and revalidated. A refresh failure shows a separate warning. Failures keep the draft and focus the first server field error.

### Gold rates

Unchanged: [gold-rates.tsx](../components/admin/gold-rates.tsx). FastAPI now requires `gold_rates.view` / `gold_rates.update`.

## 3. User roles

### Backend

| File | Responsibility |
|---|---|
| [permissions.py](../backend/app/core/permissions.py) | The permission catalogue (25 `module.action` keys). Single source of truth. |
| [0011_admin_permissions.py](../backend/alembic/versions/0011_admin_permissions.py) | `app_profile_permissions(profile_id, permission)`. Seeds every existing admin with every permission so deploys lock nobody out. |
| [identity.py](../backend/app/services/identity.py) | `effective_permissions`, `require_permission(*keys)` (any one key), `ensure_permission`, `require_super_admin`. |
| [admin_access.py](../backend/app/services/admin_access.py) | User search and the guarded access update. |
| [admin_access.py route](../backend/app/api/routes/admin_access.py) · [access_docs.py](../backend/app/api/access_docs.py) | The three routes and their OpenAPI docs and examples. |

**Policy (owner to confirm).** Super admins implicitly hold every permission; customers hold none; admins hold their stored set. Only a super admin can list users or change access. The API assigns only `admin` or `customer`; `super_admin` still comes only from `INITIAL_ADMIN_EMAIL`. Self edits and edits to super admins return 403 `ACCESS_CHANGE_FORBIDDEN`. Every profile is created from a verified identity, so promotion needs no extra verification step. Revoking sends `{"role":"customer","permissions":[]}` and keeps the account and its orders. Changes apply on the user's next request.

**Enforcement.** Every `/v1/admin/**` route declares its permission; Swagger shows it as “Required permission” and `x-required-permissions`. A test fails if an admin route has none. Deliberate exceptions: `auth-check` and the personal notification inbox (any admin) and the access routes (own checks).

| Permission | Routes |
|---|---|
| `dashboard.view` | overview |
| `products.*`, `categories.*`, `hero_banners.*` | matching list/read/create/replace/delete. The category list also accepts `products.view` because the product editor and filters need it. |
| media uploads | `create` or `edit` for the upload's `kind`; completion, deletion and cleanup check the stored image kind against the same permissions. |
| `orders.view` / `manage_delivery` / `reconcile_payments` | order list and detail / fulfilment transitions / Bachs reconciliation |
| `customers.view` / `view_order_history` | directory, metrics and profile / the order list filtered by `customer_id` (the full list needs `orders.view`) |
| `reviews.view` / `approve` / `reject` | moderation list / PATCH or bulk with `approved` / with `rejected` |
| `gold_rates.*`, `settings.update` | gold rates; settings PUT. `settings.view` is display-only because settings are public. |

### Frontend

[user-roles.tsx](../components/admin/user-roles/user-roles.tsx) reads `useAdminAccess()` first; only a super admin requests users. [role-editor.tsx](../components/admin/user-roles/role-editor.tsx) owns `execute('put', userAccessPath(id), { role, permissions })`. Add admin finds an existing account by exact email via [account-lookup.tsx](../components/admin/user-roles/account-lookup.tsx); it never creates or invites. Name and email are read-only. Your own row and super admins show a label instead of Edit. After success the sheet closes and every `/api/admin/users?…` key revalidates. Search, role filter and page live in `stores/admin-user-roles-ui.ts` and reset on logout. [permissions.ts](../lib/admin/permissions.ts) mirrors the backend catalogue; a test compares them.

## 4. Deploy and verify

1. Deploy the backend and run `python -m alembic upgrade head` (adds migration 0011). Deploy the website afterwards.
2. Sign in as the super admin from `INITIAL_ADMIN_EMAIL`. Existing admins keep full access until edited.
3. Owner checks: promote a test customer with a few permissions, confirm their denied pages show the server message, then revoke. Check both settings tabs, keyboard and focus in the sheet, and mobile layouts.
