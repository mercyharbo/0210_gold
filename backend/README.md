# 0210 Gold API

For F18, run `python -m alembic upgrade head` through `0027_adjustment_reasons` before starting the API workers. This adds a nullable reason code to existing inventory movements. Deploy all workers before enabling the new [Inventory adjustment sheet](docs/inventory.md#adjust-stock). Older adjustment clients must now send a reason code and the reviewed physical counts. Product creation still accepts opening counts. Subsequent product edits must preserve them.

For F15, run `alembic upgrade head` through `0026_external_sale_lines` after `0025_settings_edits`. Upgrade every API worker before enabling the [record sale page](docs/inventory.md#record-a-sale). Old workers cannot handle secondary products during cancellations and returns. The migration adds optional contact data and ordered product lines without rewriting historical sales. No new service or configuration is needed.

For F13, apply `0025_settings_edits` after `0024_rate_history` before starting the new backend. The migration adds one nullable JSON column on `catalog_settings` without changing current contacts, charges or thresholds. Upgrade all API workers before enabling edits in the new website. Earlier workers cannot interpret the new public fields after the first F13 save. The downgrade guard protects saved edits. See the [settings contracts and rollout](../docs/admin-settings-user-roles.md).

Apply migration `0024_rate_history` after F09 and before starting this API. See [F11 pricing history and access](docs/pricing-history.md). The [F12 pricing calculator](docs/pricing-calculator.md) requires a super admin and no additional migration or configuration.

Follow [F09 rollout](docs/dual-gold-rates.md) before starting this version. Migration `0023_dual_gold_rates` requires review of active gold prices and a coordinated worker restart. See [catalog guidance](docs/catalog-content.md) for the new optional product link. See [B04 order email](docs/order-email.md) for the optional worker and retry history.
See [F10 market rates](docs/gold-market.md) for scheduled refresh, GOLD_MARKET_MARKUP_PERCENT and owner approval. Both integrations default off.
See [B01 product variants](docs/variants.md) for stock, SKU and checkout contracts. Existing products retain their previous stock model.

For [B03 security and abuse prevention](docs/security.md), install updated dependencies and migrate through `0018_auth_limits` before deploying. Review proxy address handling and image codec support.

See [commerce reliability](docs/reliability.md) for local PostgreSQL tests and the per-worker connection budget. Defaults are five connections, zero overflow and a five-second pool wait.

The backend now uses business modules under `app/modules/`, with provider adapters
under `app/integrations/`. See [architecture and refactor status](docs/architecture.md)
for the actual directory layout, dependency rules, confirmed launch decisions and
remaining implementation checkpoints. Older implementation notes may refer to
the previous `app/services`, `app/schemas` and `app/api/routes` feature locations.
Entry points, HTTP paths, migration history and database tables are unchanged.

**Next catalog checkpoint:** migration `0012_catalog_content_skus` adds product
codes, structured content, reusable guides and suggestions. See the
[backend contract and migration guide](docs/catalog-content.md) and
[assignable frontend tasks](../docs/junior-catalog-content-integration.md).
Apply the migration to a confirmed development target before running this newer
catalog ORM revision. The structural-checkpoint compatibility statement above
describes relocation only; this catalog checkpoint introduces additive contracts.

**Gold pricing checkpoint:** migration `0013_gold_pricing` adds explicit purity
configuration, versioned manual supplier/selling rates, zero-default retail
additions, optional public selling-rate breakdowns and decimal range selection.
See [the backend pricing guide](docs/gold-pricing-v2.md) and
[owner/junior integration tasks](../docs/junior-gold-pricing-integration.md).
It does not activate a market feed, publish supplier costs or choose a business
markup. Apply to a confirmed development target before running this ORM revision.

Display branding and external `APP_NAME`/Neon email-name updates are documented in
[the branding guide](../docs/branding-update.md). Revision `0007_store_brand` updates
only the original default store name; apply it through the normal authorized migration workflow.

Render setup, production frontend origins, callback URLs and verification:
[Render deployment guide](docs/render-deployment.md).

This directory contains the standalone FastAPI backend for identity, roles,
catalog management, manual gold pricing, store settings, managed images,
checkout/payments, customer accounts, reviews, notifications and fulfilment.
The migrated storefront uses Neon. The backend is hosted on Render; remaining
commerce and account workflows are integrated into the website separately.

Public Nigerian state/FCT and LGA reads are documented under **locations** in Swagger.
The [junior address integration guide](../docs/junior-address-integration.md) covers
the existing address CRUD contracts, validation, messages and future frontend wiring.
Frontend integration and type regeneration are deliberately deferred to that task.

Public/admin product reads support documented reusable filters and sorting; see
[catalog filters and homepage integration](docs/catalog-filters.md) for query examples,
price/stock semantics, permissions and pagination. All filters also appear in Swagger.

Admin product CRUD is connected to the website; see the
[admin product integration guide](../docs/admin-products-guide.md). Product
detail/create/update/delete responses now include documented success messages.

## Local setup

1. Create a Python 3.12 virtual environment in `backend/.venv`.
2. Install the project with `python -m pip install -e ".[dev]"` from this directory.
3. Run `neon login` and `neon deploy` from the repository root to pull Neon
   variables into the root `.env.local` (or `.env` when it exists). The backend
   reads these files automatically. A `backend/.env` file can override them.
   Set `BACKEND_URL=http://127.0.0.1:8000` in the root environment file for Next.js.
4. Start the API from the repository root with `pnpm dev:backend` on Windows.
   From this directory with the virtual environment active, use `python -m app`.
   This selects a psycopg-compatible
   event loop on Windows. On Linux hosting, Uvicorn's default loop also works.
5. Start Next.js from the repository root with `pnpm dev`.

The browser-facing health endpoint is `http://localhost:4000/api/health`.
FastAPI documentation is available at `http://localhost:8000/docs` in local
development.

## Database and tests

- Check the migration state with `python -m alembic current`.
- Create future migrations with `python -m alembic revision --autogenerate -m "description"`.
- Run backend tests with `python -m pytest`.

Do not commit `.env`, Neon credentials, or the virtual environment.

## Authentication and development branch

**Backend auth update:** FastAPI now exposes signup, login, verification, password
reset, cookie sessions, logout and Google OAuth. Setup, payloads, Swagger usage,
CSRF and later manual frontend integration are documented in
[docs/authentication.md](docs/authentication.md). Set `AUTH_SESSION_ENCRYPTION_KEY`
and run migration `0006_auth_sessions` before using the new endpoints. The existing
frontend SDK flow below remains unchanged until you integrate these APIs.

The linked `phase2-auth` Neon branch is isolated from production. Its default
expiry is seven days after creation (November 5, 2026); recreate or extend the
development branch before further testing after that date. Production infrastructure
is separate and has not been cut over.

1. Ensure root `.env.local` contains the development branch's `DATABASE_URL`,
   `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, and `NEON_AUTH_JWKS_URL`.
2. Set `NEON_AUTH_COOKIE_SECRET` to a cryptographically random secret of at
   least 32 characters. Keep it stable across server restarts.
3. Set `INITIAL_ADMIN_EMAIL` to the verified email allowed to bootstrap as
   `super_admin`. Other profiles start as `customer`. An existing profile's
   role is never changed by bootstrap.
4. From `backend`, run `python -m alembic upgrade head` using the active
   virtual environment. Migrations use the direct connection.
5. From the root, run `pnpm dev:backend`, then `pnpm dev:auth` in a second
   terminal. Open `http://localhost:4100/login`.

`pnpm dev:auth` explicitly selects Neon on port 4100. `pnpm dev` uses the
configured/default provider on port 4000. Catalog admin routes use Neon roles;
checkout, cart, legacy account operations and unmigrated admin sections remain
unavailable. No customer data or catalog inventory was migrated.

After signup, request/enter the email verification code at `/verify-email`,
sign in, and initialize the application profile at `/auth/preview/account`.
Admins can then open `/admin/products`. Password recovery uses email OTP
at `/forgot-password` and `/change-password`.

Neon owns password hashing and managed sessions. Next.js uses the official
SDK at `/api/auth/**` because OAuth and cookies require that protocol. App
profile reads use SWR; bootstrap calls `useApiRequest.execute` directly in
the owning component. Next.js derives a bearer token from its managed session
for FastAPI; clients cannot submit a different identity to the proxy.

Public API docs: `/docs`, `/redoc`, `/openapi.json`. Protected operations are
`POST /v1/auth/bootstrap` (JSON body, including `{}`), `GET /v1/auth/me`, and
`GET /v1/admin/auth-check`. Swagger's Authorize control accepts a Neon bearer
JWT from the same branch. Errors use `{success:false,status,error:{code,message,
fieldErrors?}}`; success returns `{success:true,status,data,message}`. JWTs
expire after 15 minutes; signing out ends the browser session but does not
instantly revoke an already-issued bearer JWT. Deleted or unverified identities
are rejected by FastAPI's database identity check.

Google's shared development credentials can be used during testing. Before
production activation, configure your own Google OAuth credentials, register
the Neon provider callback and app trusted origin, and configure a zero-cost
custom SMTP sender. Shared SMTP is for development. Do not activate production
checkout until the commerce features have migrated.

## Phase 3 catalog and media

Phase 4 backend setup and Bachs sandbox instructions are in
[docs/commerce.md](docs/commerce.md). The old Phase 2 development branch expired;
follow that document for the current backend branch.
Phase 5 product-sales APIs and their integration boundary are documented in
[docs/phase5.md](docs/phase5.md).

- Run `python -m alembic upgrade head` before starting the backend. Migration
  `0011_admin_permissions` grants every existing admin all permissions; manage
  access afterwards as the `INITIAL_ADMIN_EMAIL` super admin on User roles.
- `neon.ts` declares the `catalog-images` public-read bucket. Run `neon config
  plan --branch phase2-auth` before `neon deploy --branch phase2-auth`. Apply
  only to the intended development branch; no paid service is declared.
- The CLI pulls `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`,
  `AWS_ENDPOINT_URL_S3`, and `AWS_REGION` into root `.env.local`. FastAPI reads
  them directly. Never prefix credentials with `NEXT_PUBLIC_` or log signed URLs.
- Configure bucket CORS for the exact frontend origins, with PUT/GET/HEAD,
  Content-Type allowed and ETag exposed. Local origins are
  `http://localhost:4000` and `http://localhost:4100`. Add the actual hosting
  origin during Phase 6. Credentials stay in FastAPI; only the storage hostname
  is used by the Next.js image configuration.
- Public `/v1/catalog/products`, `/categories`, `/banners` and `/settings`
  require no token. Raw supplier rates are private at `/v1/admin/gold-rates`;
  the former public gold-rates route is retired. Products support `q`, category slug,
  `sort=newest|name|price_asc|price_desc`, `page`, and `page_size` (1–100).
- `/v1/catalog/products/{slug}` returns ordered media and computed display
  pricing; its `/price?karat=18k` endpoint previews a selected karat. Draft,
  archived, and inactive-category products return 404 publicly.
- `GET /v1/admin/products?q=0210-rg` requires `products.view` and matches partial
  names or product SKUs case-insensitively before pagination. Public catalogue
  search only matches names. Deploy the API update before enabling the new search UI.
- `/v1/admin/products`, `/categories`, and `/banners` support GET/POST,
  with GET/PUT/DELETE on `/{uuid}`. PUT is a complete replacement. All admin
  operations require a verified Neon JWT and database-owned admin role.
- `/v1/admin/settings` accepts PUT; `/v1/admin/gold-rates` accepts GET/PUT. Rates are positive NGN
  per gram; omitted karats become unavailable. Fixed prices are exact configured
  prices. Gold-option prices use selected weight × alloy rate plus configured additions.
  legacy single-weight products retain their existing making charge. Decimal arithmetic
  rounds half up to whole naira. Price-on-request and missing rates return null
  amounts with explicit reason codes, never made-up fallback rates.
  See [gold option pricing](../docs/gold-pricing.md) for migration and integration requirements.
  Product reads now require migrations through `0010_gold_weight_ranges`; an older database can surface as a safe 503 DATABASE_UNAVAILABLE. Check Alembic revision and safe SQLSTATE diagnostics, then migrate the intended environment through its configured direct connection. Do not stamp revisions or run migrations automatically on application startup. Both gold migrations passed isolated PostgreSQL schema checks and were applied to the confirmed development/test database on 4 December 2026; other environments need independent verification. Range products configure one row per carat (base weight_grams=1, max_weight_grams and shared piece stock); cart/checkout send the selected whole weight. Existing exact products remain unchanged until explicit conversion.
  Banner administration and the authorize/PUT/complete image protocol are documented in [admin banner management](../docs/admin-banners.md). New banners default inactive; banner images support up to 8 MiB. No real storage upload is part of the documented automated checks.
- Upload flow: POST `/v1/admin/media/uploads` with kind, MIME type and byte
  length; PUT raw bytes to the returned five-minute URL; POST
  `/v1/admin/media/{uuid}/complete`; then save `{media_id,alt}` in the catalog
  record's ordered images array. No file bytes pass through Next.js.
- Product images: maximum 8, each 5 MiB; category: 1 × 5 MiB; banner: 1 ×
  8 MiB. JPEG, PNG, WebP and AVIF only. Completion validates declared size,
  MIME and file signature, then copies to a fresh immutable public key.
- DELETE `/v1/admin/media/{uuid}` rejects referenced images with 409. POST
  `/v1/admin/media/cleanup` deletes up to 100 unreferenced images older than
  24 hours. Run from Settings → Media cleanup; referenced media is preserved.
- Swagger includes payload/response models, sanitized examples, status codes,
  authentication, and field errors. Run `pnpm api:types` with FastAPI on port
  8000 whenever contracts change; generated types live in `types/api-schema.d.ts`.
- Nigerian state/FCT and local government options use the bundled dataset;
  external country/location services and GoldAPI synchronization are removed.

## Verification and rollback

Customer profile GET/PATCH integration is described in `../docs/profile-api-guide.md`.
PATCH `/v1/account/profile` accepts only changed contact names/phone (null clears a
field) and returns the saved profile with `message: "Profile updated successfully."`.
Cookie-authenticated mutations require a trusted Origin and fresh CSRF; email,
identity name and roles remain server-owned.

`python -m pytest` runs isolated unit/contract/permissions tests. The optional
`RUN_NEON_CATALOG_TESTS=1 python -m pytest tests/test_catalog_live.py -s` checks
real database and storage integration using temporary records, then removes them.
It refuses databases outside the configured development branch host.

`node scripts/test-catalog-browser.mjs` from the root performs opt-in browser QA.
Provide PLAYWRIGHT_MODULE_PATH/PLAYWRIGHT_EXECUTABLE when using an existing
Playwright runtime, plus NEON_NODE and NEON_CLI_JS for temporary account cleanup.
The fixture helper only accepts generated `.invalid` addresses on the development
branch. It is test tooling and is never an API or production authentication bypass.

Keep the previous release and its environment configuration for rollback. Setting
AUTH_PROVIDER=supabase restores legacy authentication only; it does not restore
the previous catalog pages. Roll back the release and environment together rather
than mixing legacy commerce with Neon product IDs. Never downgrade a database
containing live catalog records as part of an application rollback.

## Website checkout integration

See [checkout integration](../docs/checkout-integration.md) for the guest-cookie
ownership contract, migration `0008_guest_checkout`, server-only pricing,
idempotent Bachs sandbox recovery and the pending isolated-database checklist.
Apply/review that migration before exercising guest checkout. Live credentials
remain rejected; no production payment activation is included.

Bachs return URLs must be public HTTPS URLs. Localhost callbacks fail validation.
Use the official overlay for local testing, with the approved public return URLs;
hosted returns must be tested on the matching public frontend because cookies do
not cross between localhost and Vercel. Restart the backend after changing its
local Bachs callback configuration. Provider failures now log only safe status,
code and request-ID diagnostics and return documented, sanitized messages.

## Supplier sourcing and merchant acceptance

Apply `0017_external_sales` before running the API and payment workers. See [external sales and inventory](docs/inventory.md) for staff permissions, deposit handling and stock reconciliation.

Migration `0016_procurement` adds [procurement and receipt inspection](docs/procurement.md).
Grant orders.manage_procurement explicitly to authorised staff. Supplier orders
require a passing inspection and packaging record before customer dispatch.
Review pending orders after migration and record actual completed steps.

See [supplier availability and order acceptance](docs/supplier-availability.md) for migration
`0014_supplier_acceptance`, sourcing fields, the acceptance queue/API, permission and
CSRF requirements, immutable payment records and local verification commands. New
paid orders must be accepted before delivery; legacy orders retain their workflow.
Declined orders open a [refund case](docs/refunds.md) with migration
`0015_order_refunds`. Eligible cards support full sandbox refunds. NGN transfers
stay open for independent verification. See the guide for scopes and webhook setup.
Frontend integration and generated website types are deferred during this backend phase.

## Sandbox release checks

Use `python -m app.launch_check` in the backend environment for offline configuration checks.
It prints no credentials, makes no provider calls and exits with status 1 for incomplete
public sandbox settings. Local development origins will be flagged. Leave real payments off.

[Launch checklist](../docs/launch-readiness.md) covers catalogue monitoring, recovery,
checkout concurrency and remaining deployment verification. The [read-only operations
report](docs/launch-monitor.sql) assumes the current migrations. Neither check schedules
work, sends email or changes hosted configuration.
