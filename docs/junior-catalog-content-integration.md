# Catalog integration: assignable frontend handoff

## Scope and release gate

Backend implementation is local. No remote migration, deployment, frontend code
or generated frontend types changed in this batch. Coordinate these tasks between
the owner and junior; suggested ownership is below, not an external assignment.

This batch provides category-family product codes, structured content, shared
care, sizing and authenticity guides and suggestions. It does not enable independently stocked
size/colour variants, new gold purities/rate automation, supplier availability,
order acceptance, refunds, deposits, instalments or wallets. Existing purchasing
and gold-range piece stock remain authoritative. Do not build controls for those
pending capabilities or describe current stock as supplier availability.

Before integration, the owner must test/apply migration `0012_catalog_content_skus`
to the explicitly selected development database through the normal Alembic
workflow, then run the matching backend. Do not deploy this application revision
against an unmigrated database: ORM catalog reads need the new columns/tables.
Do not reset test records or run migrations against an assumed production target.
Existing Render startup runs migrations; review this carefully before any push or
deployment. No push, remote migration or deployment is authorised by this document.

## Assignment board

| ID | Suggested owner | Task | Dependency | Completion evidence |
| --- | --- | --- | --- | --- |
| C01 | Owner | Development migration, backend smoke checks, frontend contract generation | Backend available | Matching schema/API; generated diff reviewed |
| C02 | Junior | Category SKU-code form and product code display | C01 | Custom category can create product; immutable code errors shown |
| C03 | Junior | Product content form, defaults, validation, payload and duplication | C01 | Save/edit/clear/reopen preserve intended content |
| C04 | Junior | Shared care, sizing and authenticity guide list/editor and selectors | C01 | Pagination, activation, shared-edit warning, reference errors |
| C05 | Owner + junior | Safe Markdown renderer and product-information sections | C03, C04 | HTML/unsafe links blocked; no duplicate legacy content |
| C06 | Junior | Curated selection editor and public suggestions | C01, C03 | Ordering saved; real API cards; empty/error states |
| C07 | Owner | Metadata, structured-data and consent-aware analytics review | C05, C06 | Correct real SKU/content; indexing and consent gates preserved |
| C08 | Owner + junior | Integration QA and release review | All above | Checks below; no unsupported workflow claims |

## C01 — contracts and architecture

1. Run the migrated local backend from `backend/` using `.venv/Scripts/python.exe -m app`.
2. Inspect `/docs` and `/openapi.json`. At the repository root run `pnpm api:types`
   against that local backend. Do not hand-edit `types/api-schema.d.ts`.
3. Keep `types/catalog.ts` aliases based on generated schemas. Add guide aliases
   for `GuideData`, `GuideBody` and `GuidePage`, and a product recommendation array
   alias if useful; do not maintain competing handwritten API contracts.
4. Update runtime validation/default/payload code in `lib/validations/` alongside
   the form changes. Check JSON decimals: weights/dimensions are serialized as
   decimal strings; do not silently round them in payload helpers.
5. Follow `nextjs-api-state`: admin reads in `hooks/use-admin-endpoint.ts`, public
   reads in `hooks/use-catalog-endpoint.ts`, all through `useApiRead` and the shared
   `apiFetcher`. Mutation-owning forms call `useApiRequest` directly with visible
   method/path/payload. Its execute paths follow the existing `/admin/...` form
   convention; the shared client supplies same-origin `/api`.
6. Do not add proxy endpoint allowlists. Browser `/api/catalog/...` maps to backend
   `/v1/catalog/...`; `/api/admin/...` maps to `/v1/admin/...` automatically.
7. React Hook Form owns inputs. New cross-component UI state belongs in focused
   stores with selector hooks and reset actions; SWR owns records/read states.
   Keep mutation loading/errors in `useApiRequest`, never in stores.

## C02 — category codes and product identifiers

Owning files: `components/admin/categories/category-fields.tsx`,
`category-form.tsx`, `categories-table.tsx`, `lib/validations/admin-category.ts`,
`components/admin/products/products-table.tsx` and the product editor.

- `CategoryBody`/`CategoryData.sku_code`: optional/null or 2–4 uppercase ASCII
  letters. Known category names infer BR, NC, ER, RG, PD, AN, WT, JS, SH, BG or TS.
  Other categories need an explicitly chosen code before new products can be added.
- Show the saved code read-only once assigned. It cannot be changed; an omitted
  or null code on an older client does not erase it. The code is not category ID.
- Categories can intentionally share a family code/counter (e.g. subcategories).
  Do not validate code uniqueness in the browser or generate the next number.
- `ProductData.sku` is server-assigned and read-only, e.g. `0210-BR-0001`.
  Legacy/unmapped products may return null. Show a clear unset state, never make
  up a code. Product UUIDs remain relationship, cart and analytics identifiers.
- Never send `sku`, embedded guide objects, timestamps or display_price in a
  product write. Client-assigned `sku` is rejected with 422.
- A product's code survives renaming and recategorisation. Duplication requests a
  new product with no SKU; the server allocates a new number. Four digits are
  minimum padding, not a maximum. Do not add a fixed-length four-digit regex.
- New cart/checkout quote lines and order snapshots also carry optional `sku`.
  Historical/unmapped lines return null. Use the saved line value for an optional
  order-code display; do not replace it with the current catalog record. Continue
  submitting product UUIDs, never SKU or browser-calculated monetary fields.
- Inline `CATEGORY_SKU_REQUIRED` on `category_id`; direct the operator to category
  setup. Show `SKU_CODE_IMMUTABLE` without resetting the form.

## C03 — product content inputs

Owning files: `components/admin/products/product-general-fields.tsx`,
`product-settings-fields.tsx`, `product-form.tsx`, `lib/validations/admin-product.ts`,
and `lib/catalog/duplicate.ts`. Extract named sections before files reach 200 lines.

| Write field | Input/limits | Clearing |
| --- | --- | --- |
| `product_type` | jewellery, clothing, footwear, bag, accessory, other | Explicit other |
| `audiences` | Unique list: women, men, unisex, children; max 4 | [] |
| `short_description` | Plain text, max 500 | Empty string |
| `extended_description_markdown` | Markdown source, max 30,000 | Empty string |
| `key_highlights` | Ordered list, max 20; nonempty items max 300 | [] |
| `material` | Plain text, 1..300 | null |
| `length_mm`, `width_mm`, `height_mm` | Positive decimal, max 3 decimals; millimetres | null |
| `authenticity_information` | Owner-verified plain text, 1..5,000 | null |
| `care_guide_id`, `size_guide_id`, `authenticity_guide_id` | Existing UUID matching care/sizing/authenticity | null |
| `related_product_ids` | Ordered unique UUIDs, max 12; cannot include self | [] |

Legacy `description`, `details`, `note`, `gold_weight_grams`, pricing/options and
images remain supported. Keep sending required legacy fields until their later
retirement is explicitly implemented; do not assume short_description replaces
the required description request field. Do not copy specifications into prose.

Omitted new fields preserve saved values on PUT. Explicit empty/null values clear
them. Initialise controls from the returned product before sending empties;
loading an older form must not clear authored content accidentally. Preserve new
fields through duplication while excluding identity, SKU, self-related references
and existing gold option IDs/stock as required by current duplication safeguards.

Map server `error.fieldErrors` inline and focus the first invalid field. Prevent
duplicate submissions, preserve failed input, and reset/close only on successful
write. Use the server's success/error message; separate refresh failure from write
failure. Revalidate public/admin product, detail and suggestion keys after saves.

## C04 — reusable guides

Add thin admin route pages only after agreeing navigation placement. Proposed UI
folder: `components/admin/product-guides/`.

| Browser request | Response `data` | Success message |
| --- | --- | --- |
| GET `/api/admin/product-guides?kind=care&page=1&page_size=24` | GuidePage | Product guides retrieved successfully. |
| GET `/api/admin/product-guides/{id}` | GuideData | Product guide retrieved successfully. |
| POST `/api/admin/product-guides` | GuideData, status 201 | Product guide created successfully. |
| PUT `/api/admin/product-guides/{id}` | GuideData | Product guide updated successfully. |

GuideBody: `kind: care|sizing|authenticity`, `title` (1..150), `content_markdown` (1..20,000),
`is_active` (default false). Kind is immutable; create another guide instead of
switching kinds. PUT replaces the guide. No DELETE endpoint exists.

List results include inactive guides, title/ID sorting and total/page/page_size;
page_size is capped at 100. Do not assume the first page contains all guides.
Use the detail read for editing/linking a selected ID missing from the first page.
Warn that editing a shared guide affects every linked product. Care guides can
contain jewellery cleaning or clothing/dry-cleaning instructions; sizing guides
must explicitly identify units and sizing systems. No fictional content/policies.

Admin product responses embed inactive guides for editing. Public product
responses embed only active linked guides as `care_guide`, `size_guide` and `authenticity_guide`. Missing
or inactive embedded content is null. Hide empty public sections. Deactivation
retains links; it is not a product write or record deletion. Guide reads/writes
require admin/super_admin; cookie mutations require CSRF managed by useApiRequest.

Revalidate guide keys and affected product/suggestion reads after guide changes.
Extend `lib/catalog/cache.ts` deliberately: its current CatalogKind does not cover
product-guides. Do not simulate successful saves or use mock records as real data.

## C05 — storefront product information and Markdown

Active route: `app/(index)/products/[slug]/page.tsx`; active components:
`components/catalog/product-detail.tsx` and `product-information.tsx`.
The similarly named `components/index/product-details/` files are legacy; do not
wire the new features there accidentally.

- Intro: short_description when nonempty; otherwise legacy description.
- Show highlights as a semantic list. Give extended description its own section.
- Render material, positive dimensions with mm units, existing weight/purity
  facts and owner-authored authenticity information only when present.
- Show verified product facts first and the active shared authenticity guide below
  in one Authenticity section. Either can appear alone. Hide the section if both
  are empty. Clearing a guide must preserve verified facts.
- Render active care and sizing guides as separate named sections. Retain shared
  delivery/support links; never convert a care guide into a delivery policy.
- Keep legacy details/note available without duplicating every paragraph. Do not
  invent certifications, stock claims, delivery guarantees or reviews.
- Agree one maintained Markdown renderer before adding a dependency. Disable raw
  HTML, reject javascript/data links, handle external links safely and constrain
  long tables/words on mobile. Avoid untrusted dangerouslySetInnerHTML. Preview
  admin Markdown with the same rules. Test script tags, event attributes, unsafe
  links and malformed/oversized content. The backend stores source, not safe HTML.

## C06 — suggestions and curated selection

Browser GET `/api/catalog/products/{encodedSlug}/recommendations?limit=8` returns
`ApiSuccess<CatalogProduct[]>`; limit 1..12. Success message is
`Product suggestions retrieved successfully.` Source must be publicly visible.

Backend ordering: valid curated items first, then same category/type, with basic
configured audience compatibility. It filters unavailable/non-positive-priced
items, the current product, duplicates and hidden products/categories. Fallback
examines at most 48 candidates; fewer than requested or [] is valid. This is a
stock snapshot, not a reservation or supplier guarantee. No recommendation reason
or claim of popularity is returned: label the section “You may also like”.

Create a focused public read hook through useApiRead with an encoded slug key.
Reuse current product cards/navigation rather than duplicating purchase controls.
Keep suggestion failures independent of the main product purchase flow. Use
ApiFeedback with retry, bounded skeletons, and hide the section for an empty list.
Do not insert placeholder cards, cache private admin responses as public, or
generate random client-side recommendations.

For the admin curated picker use the existing admin product search/list hook;
retain selected records across paginated search. Save ordered IDs in the owning
product form. Public product responses intentionally return an empty
related_product_ids list; the public suggestions endpoint is the source of cards.
Do not reconstruct curated settings from that public response.

## C07/C08 — review and acceptance checks

- Update metadata descriptions to prefer nonempty short_description, with legacy
  fallback. Do not use raw Markdown as metadata. Product JSON-LD currently uses
  `sku: product.id`: use the actual returned SKU when nonnull, otherwise omit SKU.
  Keep product UUIDs as internal identity; ensure visible content matches schema.
- Preserve existing launch-domain/indexing opt-in and private admin noindex rules.
  New admin guide pages must include metadata/accessibility/analytics review.
- Reuse existing consent-gated view_item_list/select_item helpers where applicable
  for real suggestions, with backend product IDs, NGN values and a clear list
  context. Do not send source Markdown, search text, private information or SKU as
  a replacement analytics ID. No new tracking tags or checkout/purchase events.
- Check mobile/tablet/desktop wrapping, keyboard selection/reordering, dialog focus
  and return, labels/inline errors, visible focus, readable text and browser zoom.
- Follow AGENTS.md: parent gap spacing, no tracking/uppercase/zinc utilities,
  semantic theme colours, readable minimum text-xs, files below 200 lines.
- Check missing/null SKU, empty/inactive guides, legacy-only content, blank/long
  Markdown, explicit clears, failed saves, stale references, real server messages,
  successful write followed by failed refresh, duplication and logout reset.
- Verify inaccessible product suggestions return 404 and recommendation failures
  do not block checkout. Recheck all existing gold options/reservation safeguards.
- Run focused frontend request/validation tests, TypeScript, changed-file lint
  and a production build at integration completion. Owner handles visual/browser
  checks unless explicitly requesting agent browser work. Report untested checks.

## Still pending after this handoff

Independently stocked variant SKUs and variant purchasing; configurable gold
purities, rates and retail premium breakdown; supplier-backed availability;
offline-sale inventory workflow; acceptance/procurement/inspection; refunds;
multi-connection PostgreSQL/load tests; production migration/deployment. Do not
mark those complete because these new catalog fields are available.

Integration with current admin permissions: guide list/detail require `products.view`; guide create/replace require `products.edit`; super_admin retains full access. Enforce these controls in the UI using the existing admin access model, while the backend remains authoritative.
