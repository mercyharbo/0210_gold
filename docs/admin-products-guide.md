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
  `handleUpdateProduct` visibly call POST/PUT with `productPayload(values)`.
- `products-client.tsx`: `handleDeleteProducts` calls DELETE after `ConfirmDialog`.
- `useApiRequest` adds fresh CSRF and cookies. The automatic Next.js
  proxy forwards to FastAPI, which independently enforces administrator permissions.

Routes: `/admin/products`, `/admin/products/new`, `/admin/products/{id}`. The older
`/{id}/edit` route redirects to the single editor. Initial reads show plain loading
text. IDs remain opaque in the UI; FastAPI validates their contract.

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
Care and sizing selectors save guide IDs. Authenticity remains product-specific.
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
