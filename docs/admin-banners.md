# Admin banner management

Implemented locally on 4 December 2026. No banners or storage objects were created on the configured development service during verification.

## Workflow and layout

Use `/admin/hero-banners` for the image-led list, `/new` for creation and `/{id}` for editing. Search matches titles locally; All/Active/Inactive filters the complete response without a new endpoint. The grid uses one mobile, two tablet and three desktop columns. The editor has a two-thirds content column and one-third draft preview/settings column, stacking on mobile.

New banners are inactive by default in the form, API and ORM. Activation is explicit and takes effect after saving. The form supports title, description, an existing internal destination, one image with alternative text, visibility and display order. Lower orders appear first, followed by ascending creation date and ID. Existing banners are not rewritten by the default change. Delete requires confirmation, removes only the record and leaves managed media eligible for existing cleanup after 24 hours.

The approved [Adesunloro Koye promotion-management reference](https://dribbble.com/shots/26728356-Promotion-Editing-page-Ecommerce-Admin-page) was revisited through the page and HTML. Its full design artwork remained unavailable; the accessible image link was an unrelated Dribbble announcement asset. No exact proportions or pixel-exact reproduction are claimed. The implementation follows the approved card/editor arrangement using the existing General Sans, semantic theme and admin components. No dashboard artwork was generated.

## Contracts and ownership

- GET `/api/admin/banners` and GET `/api/admin/banners/{id}` use focused runtime-validated SWR hooks. Initial loading uses matched skeletons; background reads retain content/drafts. Authorization failures suppress retained private forms/cards. Missing records show safe feedback and a list link.
- POST `/api/admin/banners` creates; PUT `/{id}` fully replaces; DELETE `/{id}` takes no body. Fields: title 1–200, description 1–5,000, internal route at most 300 characters, boolean is_active, nonnegative 32-bit integer sort_order and exactly one completed banner image with alt text 1–300. Backend stripping/validation remains authoritative. External/protocol-relative destinations and backslashes are rejected.
- Browser writes use the existing useApiRequest transport and automatic CSRF; methods, payloads and paths stay visible in the owning form/list. RHF owns drafts. The small banner UI store owns search, visibility and delete selection only and resets on logout. SWR owns fetched records and refreshes.
- Successful writes revalidate admin/public banner caches only. A subsequent refresh failure reports a separate warning, never another save request. Forms reset and navigate only after confirmed save success. Existing five-minute silent polling remains unchanged.

## Image protocol

Choose one JPEG/PNG/WebP/AVIF file up to 8 MiB. POST `/api/admin/media/uploads` with kind banner, content_type and exact size; PUT the raw file to the returned short-lived storage URL using its headers; POST `/api/admin/media/{id}/complete` with no body. Only successful completion replaces the form's selected image. The final banner save attaches it. Failed authorization/storage/completion preserves the old image and draft alt text. Pending uploads remain eligible for existing cleanup; no attached image is deleted by the form.

The shared dropzone accepts size guidance while retaining the 5 MiB product/category default. Saving and repeat uploads are blocked while completion is pending. Never log/persist signed upload URLs. The backend preserves signature/size/type validation, immutable final keys and idempotent completion. Success messages and accurate banner/media Swagger examples are included; frontend contracts are regenerated.

## Homepage and verification

The homepage continues to read active banners through its existing public hook. Public/admin ordering is aligned. Hero composition, animation, fallback, metadata and consent behavior were not changed. Admin routes retain inherited noindex and analytics exclusion; no event system or new tracking was added.

Focused tests cover contracts, roles/CSRF, limits, defaults, CRUD, ordering, image retention, completion replay, upload failures, local filters, draft retention, loading, inaccessible records and cache warnings. Storage is mocked and records live only in disposable SQLite. No real upload, visual/keyboard/browser test or production deployment is claimed. Owner checks: card proportions, preview crop, mobile stacking, keyboard switch/dialog behavior, real authorized upload and homepage presentation.

## Product 503 resolution

The configured development database was still at 0008_guest_checkout and lacked the fields/table required by the pending gold-option code. The owner explicitly confirmed this configured database is development/test and authorized migration.

Migration 0009_gold_options first passed against empty copies of the existing tables in an isolated transactional PostgreSQL schema. The schema test was rolled back. Alembic then applied that existing migration through the direct configured connection. Both runtime pooled and direct connections subsequently read the product/option tables at revision 0009. Read-only requests through actual storefront/admin list/detail handlers and price sorting returned 200; admin identity was mocked for that handler check. No product, order, payment or customer record was edited.

The pooled connection initially timed out but succeeded on the subsequent verification; no environment changes or connection fallback were introduced. Database logs now include only exception class and safe SQLSTATE, never raw statements, parameters or credentials. Other environments are not migrated by this work and require their own version check before deploying the gold-option code.
