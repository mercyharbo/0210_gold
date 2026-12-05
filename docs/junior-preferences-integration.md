# Shopping preferences: frontend handoff

The preferences form is integrated locally following the two-read approach below. The feature branch was reviewed on 5 December 2026, with additional draft-preservation, authorization and refresh-recovery checks. Follow `AGENTS.md`, use the `nextjs-api-state` skill, and retain the existing preferences layout. Browser and live-account verification remain pending.

## 1. Understand the two reads

| Browser URL | Response `data` | Purpose |
| --- | --- | --- |
| `GET /api/catalog/categories` | Array of active `CategoryData` records | All available choices, with `id`, `name`, `slug`, `category_type`, `description`, `images`, ordering/featured fields and timestamps |
| `GET /api/account/category-preferences` | `{ "category_ids": ["category-uuid"] }` | The signed-in customer's selected active categories |

The proxy maps `/api/**` to `/v1/**` automatically. Add no endpoint registration or allowlist. No separate request per selected category is needed. Map the category list once, and check membership by ID: `selectedIds.includes(category.id)`. Display `category.name` and its optional description; reuse the existing image data only if the existing design needs it. A category is an available choice; membership determines whether its checkbox is selected.

GET preferences returns `message: "Shopping preferences loaded."`. An empty `category_ids` array means no active selections, not a failure. A failed category read is not an empty catalog. A failed preferences read must not initialize a supposedly empty selection that can then overwrite existing choices.

Only active category IDs are returned, matching the public list. Inactive memberships remain stored and can reappear after reactivation if preferences have not been replaced. PUT replaces all saved memberships, including hidden inactive ones. Never send IDs absent from the latest active category list.

## 2. Reuse the contracts and read hooks

- Generated models are `components['schemas']['PreferencesBody']` and `components['schemas']['CategoryData']` in `types/api-schema.d.ts`. Add simple aliases in `types/account.ts` if useful; do not duplicate interfaces or edit generated declarations.
- Reuse `useCatalogCategories()` and type the existing `useAccountPreferences()` through `useApiRead`. Keep a shared preferences key in that focused hook module so reads and refreshes match.
- SWR owns GET data, loading, errors and cache. Do not copy server records into Zustand or define a local fetcher. React Hook Form owns the editable checkbox selection.
- Types were regenerated with this backend change. After future contract changes, run the backend locally and `npm.cmd run api:types`; never generate against a different stale API instance.

## 3. Initialize and preserve the form

- Wait for both reads before initializing. Render the existing skeleton for initial loading, `ApiFeedback` with the relevant `mutate` for each read failure, and a genuine empty choices state only after a successful empty category read.
- Reset the form from the saved IDs when the account/data first becomes available. Do not reset on every background refresh and erase unsaved edits. Guard resets with the current account and dirty/submitting state; existing session logout clears account-scoped SWR data.
- Use backend category IDs as checkbox values and keys. Preserve catalog ordering. Use React Hook Form and Zod, allow at most 100 unique UUIDs, and treat `[]` as valid. Validate against successfully loaded active choices before saving.
- If choices change during editing, ask the customer to review any no-longer-available selection rather than silently saving stale IDs. Retain remaining edits. Do not render a category-read failure as zero choices.

## 4. Save directly in the owning component

Import `useApiRequest` inside the existing preferences form. Keep the method, endpoint and payload visible in its submit handler:

```ts
const { execute, loading } = useApiRequest<PreferencesBody, PreferencesBody>()

const response = await execute('put', '/account/category-preferences', {
  category_ids: values.categoryIds,
})
```

Use aliases for the generated type rather than handwritten copies. Send the complete desired selection, not only added IDs. Always include `category_ids`: `{}` and `null` are rejected with 422. Only `{ "category_ids": [] }` deliberately clears all selections. Send no account ID, category objects, names or server-owned fields. This is PUT, not POST/PATCH.

The shared hook supplies fresh CSRF automatically. Do not add custom fetches, authorization headers or CSRF handling. The backend requires a verified signed-in account and initialized profile; guest checkout cookies do not grant preferences access.

## 5. Handle success and failure correctly

- Prevent duplicate submissions and disable conflicting edits while saving. Preserve form input on failure.
- Successful PUT returns the saved active IDs and `message: "Shopping preferences saved."`. Show that server message through the shared toast and use the returned selection as the saved form state.
- Only after success, refresh the shared preferences GET. A refresh failure means the save succeeded: show a separate warning and retry the GET, never automatically repeat the PUT. Preserve the saved selection while recovering the read.
- Display `ApiError.message` through the shared mutation toast. Map `fieldErrors.category_ids` and indexed keys such as `category_ids.0` to the selection field. Focus the group/first relevant checkbox and give the group an accessible error description.
- `422 INVALID_CATEGORY` means one or more IDs are missing/inactive. Refresh the available choices, preserve safe edits and request review. Duplicates, invalid UUIDs, over 100 selections, missing or null fields also return documented 422 validation errors.
- Keep authentication/session handling centralized: 401 sign-in required, 403 unverified identity or rejected Origin/CSRF, 409 profile not initialized, and 500/503 service failures. Do not add custom component redirect effects or expose raw errors.

## 6. Acceptance checks

Verify saved selections load, unselected choices remain visible, multiple selections save, an explicit empty selection clears, and missing/invalid payloads cannot clear accidentally. Check active/inactive changes, field errors, read failures/retries, duplicate clicks, preserved edits, successful-save/failed-refresh recovery and account isolation with mocked dependencies first.

Run TypeScript and changed-file lint. Use Tailwind presets and semantic colors; do not reintroduce `font-light`, `text-gray-600`, brand hex colors or new styling systems. Keep this account page noindex and excluded from analytics; send no customer data in analytics. Do not change checkout or add product recommendations, new endpoints or new dependencies.

Live database concurrency and deployed behavior are not established by the mocked checks. Browser/visual verification remains with the owner unless explicitly authorized.
