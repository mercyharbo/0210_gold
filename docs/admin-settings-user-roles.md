# Admin Settings and User roles — developer handoff

**Updated 27 December 2026.** General and Delivery use independent revisions. Pricing tools link to the F09-F12 pages according to the administrator's access.

[Swagger UI](https://zero210-gold.onrender.com/docs) · [ReDoc](https://zero210-gold.onrender.com/redoc) · [OpenAPI JSON](https://zero210-gold.onrender.com/openapi.json) · [Local Swagger](http://127.0.0.1:8000/docs)

## 1. Available endpoints

Click the method to open its Swagger operation. Use the browser paths below in Next.js. The proxy maps `/api/` to FastAPI’s `/v1/`. GET requests have no body.

| Swagger | Browser path | Use |
|---|---|---|
| [GET](https://zero210-gold.onrender.com/docs#/identity/checkAdminAccess) | `/api/admin/auth-check` | `useAdminCheck(true)` returns the current admin profile and role. It does not list users or permissions. |
| [GET](https://zero210-gold.onrender.com/docs#/catalog%20settings/getStorefrontSettings) | `/api/catalog/settings` | [Read settings](https://zero210-gold.onrender.com/v1/catalog/settings) with `useCatalogSettings()`. Public data only. |
| GET | `/api/admin/settings` | Private settings and latest section edits. Requires `settings.view`. |
| PATCH | `/api/admin/settings` | Save one complete section. Requires `settings.update`. |
| POST | `/api/admin/settings/delivery-preview` | Calculate a sample without saving. Requires `settings.view`. |
| PUT | `/api/admin/settings` | Deprecated full replacement, subject to both revision checks. |
| GET, PUT | Individual gold rates and purities | [F09 contracts](../backend/docs/dual-gold-rates.md) |

| [GET](https://zero210-gold.onrender.com/docs#/admin%20access/getAdminAccess) | `/api/admin/access` | `useAdminAccess()`: the caller's `id`, `role` and effective `permissions`. Any admin. |
| [GET](https://zero210-gold.onrender.com/docs#/admin%20access/listAdminUsers) | `/api/admin/users` | `useAdminUsers(query)`: `q`, `role`, `page`, `page_size=24`. Super admin only. |
| [PUT](https://zero210-gold.onrender.com/docs#/admin%20access/replaceUserAccess) | `/api/admin/users/{id}/access` | Replace a user's role and permissions. Super admin only. |
| [GET](https://zero210-gold.onrender.com/docs#/authentication/getAuthCsrf) | `/api/auth/csrf` | Handled automatically by `useApiRequest` for writes. |

Use a verified `admin` or `super_admin` account. Send JSON via [useApiRequest](../hooks/use-api-request.ts) in the form. It handles cookies, CSRF and the API prefix. Test writes locally.

## 2. Settings

[Settings](../components/admin/settings/admin-settings.tsx) mounts both section forms for staff with `settings.view`. Only staff with `settings.update` can save. The [admin read](../hooks/use-admin-endpoint.ts) loads contact and delivery values plus the last editor, time and UUID revision for each section. The storefront receives only public fields. The editor ID, name, timestamp and revision are private. Do not enter a private address, phone or unconfirmed delivery terms in the public fields.

The [form](../components/admin/settings/settings-form.tsx) sends a single section via PATCH. Send `expected_revision` from the reviewed section, explicitly null for a section without an edit stamp. Empty contacts and coverage are allowed. Leave all three schedule fields null until both bounds and the day type are known. Coverage is descriptive and does not restrict shipping destinations. The public API exposes these optional fields for future storefront use.

A transaction lock serializes first creation and later updates. Each section has an independent revision. A 409 SETTINGS_CHANGED keeps the unsaved form and refreshes the server copy. Discard to load it before reapplying edits. A successful save resets only that tab and refreshes both caches with separate projections. The deprecated PUT replaces both sections, including defaulting omitted fields. Provide `general_revision` and `delivery_revision` query parameters for every previously saved section. Unversioned clients receive 409 after the first edit.

### Delivery

The preview takes a positive NGN subtotal plus the three fee fields. It uses the same fee calculation as checkout and the private pricing calculator. It never saves a setting or creates an order.

| Mode | Local fee | Threshold | Checkout |
|---|---|---|---|
| included | 0 | 0 | No extra fee |
| flat | Positive | 0 | Charge the same fee per order |
| threshold | Positive | Positive | Waive the fee at or above the threshold |

Existing values determine the initial mode. No fee or dispatch promise is automatically activated. Fees use up to two decimals. A changed quote requires renewed customer review. Existing orders retain accepted totals. General and Delivery cannot modify exchange rates, UK rates or the NGN currency setting.

The shipping information page reads the public coverage and local fee terms.
It omits fee amounts when the settings read fails. Customers can still contact
the store for a quote. Checkout remains authoritative for the order total.

The owner-approved shipping policy measures delivery from payment. Both stock
types have a seven-calendar-day target, including the supplier confirmation
target of 24 hours. The generic minimum/maximum day fields cannot express this
start point or confirmation step and do not override the shipping policy.
Review the policy and its metadata if the approved timing changes.

### Pricing tools

Staff with `gold_rates.view` can access Gold pricing and Pricing history. Only super admins see Market rates and Pricing calculator. Links grant no additional endpoint permissions.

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
| `gold_rates.*`, `settings.view`, `settings.update` | Gold pricing tools, private settings read and preview, settings writes respectively. |

### Frontend

[user-roles.tsx](../components/admin/user-roles/user-roles.tsx) reads `useAdminAccess()` first; only a super admin requests users. [role-editor.tsx](../components/admin/user-roles/role-editor.tsx) owns `execute('put', userAccessPath(id), { role, permissions })`. Add admin finds an existing account by exact email via [account-lookup.tsx](../components/admin/user-roles/account-lookup.tsx); it never creates or invites. Name and email are read-only. Your own row and super admins show a label instead of Edit. After success the sheet closes and every `/api/admin/users?…` key revalidates. Search, role filter and page live in `stores/admin-user-roles-ui.ts` and reset on logout. [permissions.ts](../lib/admin/permissions.ts) mirrors the backend catalogue; a test compares them.

## 4. Deploy and verify

1. Review [migration prerequisites](../backend/README.md), apply through `0025_settings_edits` and upgrade the backend before deploying the website. Verify both workers and web processes use the new release before allowing edits.
2. Sign in as the super admin from `INITIAL_ADMIN_EMAIL`. Existing admins keep full access until edited.
3. Owner checks: promote a test customer with a few permissions, confirm their denied pages show the server message, then revoke. Check both settings tabs, keyboard and focus in the sheet, and mobile layouts.
