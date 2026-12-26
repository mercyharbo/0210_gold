# Catalog content, product codes and suggestions

## Implemented contract

Migration `0012_catalog_content_skus` adds structured content to existing products,
reusable guides, curated relations and atomic family counters. It preserves legacy
descriptions/details, IDs, price/stock modes and order snapshots. It neither resets
test data nor changes gold rates, payment confirmation or stock ownership.

The frontend task board and exact file-level instructions are in
[the catalog integration handoff](../../docs/junior-catalog-content-integration.md).
Frontend generation/integration and remote migration/deployment are deferred.

### Product codes

Categories accept optional `sku_code` (2–4 uppercase ASCII letters). Known names
infer BR/NC/ER/RG/PD/AN/WT/JS/SH/BG/TS. Codes are immutable once assigned. Multiple
categories may deliberately share a family; counters are keyed by family code.

New products need a configured category family. The server allocates
`0210-CODE-NNNN` atomically using PostgreSQL INSERT ON CONFLICT DO UPDATE RETURNING
within the product transaction. At least four digits are padded; longer numbers
are retained. Failed product writes roll back allocation. Counters survive product
and category deletion. Committed product codes never change on recategorisation.
Neither counting products nor client-generated codes is supported.

These remain the parent codes. See [B01 variants](variants.md) for independently
stocked fixed-price combinations and server-assigned SKU suffixes.

The migration recognises exact mapped category names/slugs, assigns family codes
and deterministically numbers existing products by creation time/ID across each
family. Unknown categories and their products remain null-coded until configured.
Saving a legacy product after configuring its category assigns a missing code;
it never replaces an existing code. No record is deleted.

New quote lines snapshot `sku`; owned order/cart/checkout responses declare it
optional/null for historical or unmapped records. Browser requests still use UUIDs
and cannot supply SKU or amounts. Assigning a code changes a pending quote's
snapshot and may require renewed review; existing created orders remain unchanged.

### Product content

`ProductBody` supports `product_type`, `audiences`, `short_description`,
`extended_description_markdown`, `key_highlights`, `material`, `length_mm`,
`width_mm`, `height_mm`, `authenticity_information`, `care_guide_id`,
`size_guide_id`, `authenticity_guide_id` and `related_product_ids`. Schemas in `/docs` declare limits,
enum values, nullability, units and defaults. Dimensions are positive decimal
millimetres with at most three decimal places. Existing gram fields are unchanged.

Legacy description/details remain separate. Omitting new fields in PUT preserves
stored values; explicit null/empty clears supported nullable/list/text fields.
No existing prose is automatically reclassified or replaced with generated copy.
Guide references must exist with the correct kind; related targets must exist,
be unique, exclude self and number no more than 12. Curated target IDs and inactive
guide content are returned only through administrator product reads/write responses.
Public product/list responses embed only active guides and return no curated IDs.

Markdown is bounded source text, not safe HTML. Consumers must disable raw HTML
and unsafe URL schemes. Authenticity copy must be owner-verified. Shared business
policies, authenticity evidence management and material-composition modelling
remain separate work; no certification/delivery promise is inferred.

### Admin product review

`GET /v1/admin/products/{identifier}` accepts a product UUID. A verified administrator
with `products.view` or a super admin can use a session or bearer identity.
The success envelope contains `AdminProductDetail` with the existing product
fields plus the following read-only data.

| Field | Meaning |
| --- | --- |
| `available_stock` | Owned pieces after unexpired holds. For gold options and variants this sums remaining pieces across selections. Null for supplier-backed products. |
| `storefront_visible` | Both category and product are active. Purchasing still depends on availability and pricing. |
| `related_products` | Up to 12 manually linked summaries in saved order, including drafts. Each contains ID, name, SKU, status, primary image or null, pricing type and calculated NGN display price. |

The endpoint uses batched catalog reads. Public recommendations remain separate
and visibility-filtered. Writes still accept only product input fields. Deploy
the backend before the updated frontend. F08 requires no new migration.

### Guides

Apply `0022_authenticity_guides` after `0021_order_email` before deploying these
models. It widens the guide kind column and adds an optional, restricted foreign
key. Existing product facts stay unchanged. Downgrade refuses to discard shared
authenticity guides or links.

An authenticity guide contains owner-approved Markdown shared across linked
products. Send its UUID as `authenticity_guide_id`, omit to preserve the link
during replacement, or send null to clear it. The embedded `authenticity_guide`
is null on public reads when inactive. The separate `authenticity_information`
plain text remains visible even if a guide is disabled or unlinked.


Administrator endpoints require verified admin/super_admin via the existing cookie
session or bearer identity. Cookie writes require trusted Origin and X-CSRF-Token.
Their operation IDs and messages are documented and tested in OpenAPI:

| Method/path under `/v1` | Operation ID | Behavior |
| --- | --- | --- |
| GET `/admin/product-guides` | listAdminProductGuides | Optional care/sizing/authenticity filter; page 1, page_size 24, maximum 100 |
| GET `/admin/product-guides/{identifier}` | getAdminProductGuide | UUID detail, including inactive content |
| POST `/admin/product-guides` | createProductGuide | JSON GuideBody; 201 |
| PUT `/admin/product-guides/{identifier}` | replaceProductGuide | Full replacement; immutable kind |

GuideBody contains kind (care/sizing/authenticity), title, content_markdown and is_active.
Guides default inactive. Deactivation hides public content without deleting links;
there is no delete endpoint. An edit affects every linked product. Missing guides
return 404 GUIDE_NOT_FOUND; changing kind returns 409 GUIDE_KIND_IMMUTABLE.
Bad content references return 422 INVALID_PRODUCT_CONTENT. Validation/auth/CSRF
and dependency errors retain the established safe error envelope.

### Suggestions

Public GET `/v1/catalog/products/{slug}/recommendations?limit=8` returns an
ApiSuccess array of ProductData and `Product suggestions retrieved successfully.`
Limit is 1..12. The source must be publicly visible or returns 404 NOT_FOUND.

Curated selections appear first, then same category/type. Both use current public
visibility, positive purchasable pricing, stock after active holds and basic
configured audience compatibility. Source and duplicates are excluded. Candidate
selection is bounded (12 curated, 48 fallback), then associations/guides are loaded
in batches. Fewer results or an empty array is valid. This is neither behavioural
personalisation nor a claim of popularity. No analytics/cookie data is used.

Availability can change before checkout. The existing stock model remains in use;
this API does not assert supplier inventory or reserve anything.

## Migration and verification

Apply through the existing Alembic workflow only to an explicitly selected target
after validating backup/recovery and development integration. Do not run the new
ORM revision against schema 0010. The existing Render command automatically runs
migrations on deployment, so review release ordering before pushing/deploying.

Downgrade refuses when codes, counters, guide content, related selections or new
product content exist. It never silently drops authored information; review a
data-preservation plan first. An empty unused schema supports downgrade.

Local checks include SQLite persistence/concurrent allocation, HTTP permissions,
CSRF, schema/examples, legacy content preservation and suggestions visibility.
The actual Alembic SQL also runs on local PostgreSQL WASM (PGlite), covering
10,005 backfilled codes, shared-family counters, overflow, stock/price/content and
snapshot preservation, database constraints and unused-schema downgrade.
This does not verify multi-connection PostgreSQL locks, Neon delivery or load.

Final isolated suite: 282 passed, 51 opt-in tests skipped. Backend wheel build
passed; no application dependency declarations changed. The pre-existing
Starlette/httpx deprecation warning remains.

Reproduce isolated checks from `backend/`:

```powershell
$env:RUN_COMMERCE_DB_TESTS='0'
$env:RUN_NEON_CATALOG_TESTS='0'
$env:RUN_BACHS_SANDBOX_TESTS='0'
.\.venv\Scripts\python.exe -m pytest -o addopts= --tb=short -q
```

Optional local PostgreSQL SQL smoke check (no application dependency changes):

```powershell
npm install --prefix .pytest_cache/pg-check --no-save --package-lock=false --ignore-scripts @electric-sql/pglite
node tests/check_catalog_migration.mjs
```

No remote database/provider mutation, reset, frontend change or production
deployment is performed by those local checks. Keep the existing opt-in live
database/provider tests disabled unless explicitly running a separate checkpoint.

Integration with current admin permissions: guide list/detail require `products.view`; guide create/replace require `products.edit`; super_admin retains full access. Enforce these controls in the UI using the existing admin access model, while the backend remains authoritative.
