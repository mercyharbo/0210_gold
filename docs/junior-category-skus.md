# 0210 Gold category forms

Implement F02 first. F03 reuses the same field, validation and save flow. Keep the existing pages and layout. This assignment covers category codes only. FastAPI generates full product SKUs.

## F02 — Create category

**Page** `/admin/categories/new`

**Request** `POST /api/admin/categories` with `categories.create`

**Success** HTTP 201 with “Category created successfully.” and the saved category in `data`.

1. Add an optional **SKU code** input beside the slug in General information. Use `BR` as the placeholder. Explain that the code becomes permanent on save and can be shared by related categories.
2. Trim spaces and convert lowercase ASCII letters to uppercase before validation. Accept only 2–4 letters matching `^[A-Z]{2,4}$`. Reject digits, punctuation and internal spaces. Convert blank input to `null`. Never send an empty string.
3. When blank, explain that the server can infer a code from a recognised slug or name. Otherwise the category can be saved without a code, but new products cannot be added to it yet. Never guess the code in the browser or check it for uniqueness.
4. For Duplicate, keep the copied category inactive and unfeatured. Start with an editable blank code so the admin can deliberately reuse the original family or choose another. Save with POST and leave the original untouched.
5. Use the saved response to refresh the list. F01 should display the returned code or **Not configured**.

Example JSON for a new category

```json
{
  "name": "Bracelets",
  "slug": "bracelets",
  "category_type": "Gold",
  "sku_code": "BR",
  "description": null,
  "is_active": true,
  "is_featured": false,
  "sort_order": 0,
  "featured_sort_order": 0,
  "images": []
}
```

**Acceptance checks**

- [ ] Entering ` br ` sends `BR`. Invalid values such as `B`, `BR1`, `B-R` and `ABCDE` show an inline error without submitting.
- [ ] A recognised name with a blank code shows the server-assigned code after save. A custom category with no match shows **Not configured**.
- [ ] Two categories can share a code. A duplicate slug still shows the server error.
- [ ] Duplicate creates a separate record only after Save.

## F03 — Edit category

**Page** `/admin/categories/[id]`

**Read** `GET /api/admin/categories/{id}` with `categories.view`

**Save** `PUT /api/admin/categories/{id}` with `categories.edit`

**Success** HTTP 200 with “Category updated successfully.” and the saved category in `data`.

1. Load the category by UUID through `useAdminCategory(id)`. Keep the existing loading, retry and access-denied behaviour. An editor needs both view and edit access.
2. When the saved code exists, show it read-only. Explain “This SKU code is permanent. Renaming the category won’t change it.” Base the lock on saved data so typing the first character never locks an empty field.
3. When the saved code is null, reuse F02's optional input. Explain that a first assignment is permanent, including when the server recognises the name or slug.
4. PUT replaces the full category. Use the F02 body shape with the current values. Preserve the assigned code, active and featured flags, both sort orders, description and image. Send existing images as `{media_id, alt}` only. An empty array removes the image.
5. On HTTP 409 `SKU_CODE_IMMUTABLE`, show the server message next to the field. Keep the draft and prompt the user to reload the latest category before retrying. Never retry automatically.

**Acceptance checks**

- [ ] Assign a code to an uncoded category. Reopen it and confirm the code is read-only.
- [ ] Rename a coded category and confirm its code, image and unrelated settings are unchanged.
- [ ] An invalid code, duplicate slug or conflicting assignment preserves the draft. A forbidden or missing category never opens a blank creation form.
- [ ] After a successful edit the new code appears in F01 and works in search.

## Shared implementation

- Work in `components/admin/categories/category-fields.tsx`, `category-form.tsx`, `category-editor.tsx`, `lib/validations/admin-category.ts` and `lib/catalog/duplicate.ts`. Reuse React Hook Form, Zod and the existing setup for featured images and descriptions.
- Keep `useApiRequest().execute` in the form submit handler. Pass `/admin/categories` or `/admin/categories/{id}` to the existing client. It supplies the browser's `/api` prefix and CSRF header. Use the category UUID for edits.
- Show `error.fieldErrors` inline and focus the first invalid input. Handle 422 validation and 409 `CATALOG_CONFLICT` on slug. Show the server message for other failures. Prevent duplicate saves. Refresh affected category caches after success and return to the list. A failed refresh after a successful write must not cause a second save.
- Coordinate the shared S12 API type refresh before merging form writes. The checked-in generated types predate `sku_code`. Regenerating from the full current API also requires resolving order, product and pricing compatibility. Keep those changes separate. Never edit generated types by hand or bypass validation.
- Extend category form and duplication tests. Check keyboard focus, mobile layout, loading and errors. Run focused ESLint, `npm run typecheck` and `npm run build`. Keep admin pages private and exclude them from storefront analytics.
