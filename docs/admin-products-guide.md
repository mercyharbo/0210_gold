# Admin product integration

The list follows the current category table. Create/edit use the category form's
layout, theme, shared shadcn controls and header Save/Cancel actions. The category
UI is preserved; its dropzone and slug helper are shared without changing behavior.

## Trace a request

- `hooks/use-admin-endpoint.ts`: `useAdminProducts(query)` and `useAdminProduct(id)`
  describe same-origin GET requests through the existing `useApiRead` / `apiFetcher`.
- `stores/admin-products-ui.ts`: only filters and pagination. No server records,
  credentials or request state; logout calls its explicit reset. Search waits 300ms.
- `components/admin/products/product-form.tsx`: `handleCreateProduct` and
  `handleUpdateProduct` call POST with `productPayload(values)` and PUT with `editPayload(product, values)`.
- `products-client.tsx`: `handleDeleteProducts` calls DELETE after `ConfirmDialog`.
- `useApiRequest` adds fresh CSRF and cookies. The automatic Next.js
  proxy forwards to FastAPI, which independently enforces administrator permissions.

The list is at `/admin/products`. Use `/new` for creation, `/{id}` for details
and `/{id}/edit` for editing under that path. Save and Cancel return an editor
to the product detail page. Cancel prompts before discarding unsaved edits.

## F08 product review

Open a product from the list to review its gallery, selling price, inventory,
content, linked guides and ordered related products. The first gallery image is
primary. Select a thumbnail or use Previous and Next. Select the main image for
a larger preview. Guide previews include inactive guidance for staff review.

Recorded pieces are physical inventory. Available pieces exclude current holds.
For supplier products, check the supplier availability setting even when recorded
stock is zero. Each gold range shares one piece count. Each independently stocked
variant shows its own SKU, gallery selection and price.

The page reads `GET /api/admin/products/{id}` with `products.view`. Related summaries
arrive in the same response. Open a related item to review it in the admin area.
View on storefront appears only for an active product in an active category.
Edit product requires edit access and opens the existing F07 form.

## F07 editing and stock

- The editor rechecks the admin product before PUT. If another update is detected,
  copy any unsaved work before choosing **Reload product**. A failed refresh
  keeps the form intact. Concurrent writes between the read and PUT remain
  possible for descriptive fields. Backend stock and revision checks still apply.
- Change the recorded piece count, not the quantity remaining after reservations.
  Save zero stock before removing a saved selection. Confirm removal and save
  again. Active reservations may prevent the change.
- Keep the saved weight setup. To replace a saved karat, exact weight, size or
  colour, add a new selection and retire the old one. Review the original SKU,
  variant images and stock before saving.
- Switch a saved gold product to draft before changing to fixed pricing. To
  convert a fixed-price draft to variants, allocate the entire recorded stock.
  Keep the variant structure once saved. New variants remain in draft until
  storefront purchasing supports them.

## Product list

The admin search parameter `q` matches any part of a product name or product SKU,
ignoring case. For example, `?q=0210-rg&stock_max=5` searches names and codes
among products with at most five recorded pieces. Storefront search stays name-only.
Filtering and sorting run before counting and pagination (24 rows per page).
Category slug, status, label, availability and sort combine with inclusive NGN
price bounds (`min_price`, `max_price`) and recorded stock bounds (`stock_min`,
`stock_max`). Zero is valid. Invalid ranges leave the last valid filters applied.
Availability accounts for live reservations on owned stock and uses the merchant's
availability flag for supplier products. Supplier products can have zero owned pieces.

## Forms and media

React Hook Form owns all inputs; Zod validates supported values. New products are
drafts, with automatic name-derived slugs until manually overridden. Existing
slugs remain unchanged. A product label is a single nullable value: selecting
Featured makes an active product eligible for the homepage featured reads.

Choose a category with a configured SKU code. FastAPI assigns the product SKU.
The required description is the fallback for the optional short introduction.
The extended description stores Markdown and uses the storefront preview renderer.
Care, sizing and authenticity selectors save guide IDs. In **Product guides**,
create an Authenticity guide with approved shared wording and activate it.
In the product editor, select it under **Authenticity information**. Use the
separate text field for verified facts about that piece. Either field can be
left blank. Editing the guide updates all linked products. Deactivation hides
only the shared wording while retaining the link. Choose **No authenticity
guide** and save to unlink one product.
Related products use up to twelve ordered IDs selected by name or SKU.

Choose a fixed price with shared stock, gold options or independently priced
variants. Enabled purities come from `/api/catalog/gold-purities`. Each gold row
holds a piece count for an exact weight or a whole-gram range starting at 1 g.
FastAPI calculates gold prices and derives the price presentation for options
and variants. Publishing requires an active category, valid prices and an image.
Supplier availability is separate from physical stock and resets on duplication.

Variants use consistent size and/or colour dimensions and whole-naira prices.
Select images in display order or inherit the gallery. Replacements retain each
assignment and removals clear it. Keep variants in draft until storefront
purchasing supports selection IDs. The shared editor preserves existing variant identifiers and stock revisions.

`product-images.tsx` owns upload authorization, raw presigned PUT, completion and
failed-upload cleanup. This PUT is the documented direct-storage exception.
Up to 8 JPEG/PNG/WebP/AVIF files, 5 MiB each, upload sequentially. Only completed
media IDs and alt text enter the product payload; image URL/position are not sent.
The first ordered image is primary. Replacement preserves the original until
completion succeeds. Removal detaches on Save; abandoned/detached uploads remain
eligible for safe backend cleanup after 24 hours. Cancel does not delete shared or
saved media. Failed batches retain earlier completed draft images for correction.

Server success messages: Product retrieved/created/updated/deleted successfully.
General API feedback uses server messages in toasts; field errors remain inline.
Write success is handled before cache refresh. A refresh failure warns without
repeating POST/PUT/DELETE. Product cache invalidation covers admin lists/details,
public products and the homepage's filtered product keys.

No browser/UI tests, real catalog fixtures, paid service, deployment, migration or
unrelated admin integration is part of this update.
