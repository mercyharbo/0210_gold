# Junior task: profile address form and address-tab CRUD

## Your task and boundaries

Connect the existing profile address UI to FastAPI. Keep the current design and keep `components/profile/profile-address-dialog.tsx` in one file as requested. Backend preparation does not implement this frontend task for you.

Use the existing request setup: focused GET hooks → `useApiRead` → shared fetcher; mutations → `useApiRequest.execute` directly in the component that owns the button/form. Do not add a fetcher, mutation hook, endpoint allowlist or API-state store.

Country stays **Nigeria**. These selectors show **state/FCT** and **local government area**, not a city list. The separate optional `locality` field is free text for a city/town/neighbourhood.

## 1. Start and inspect the contracts

From the project root, run `npm run dev:backend`. Swagger is at `http://localhost:8000/docs`; inspect the **locations** and **account** sections. Use an existing verified test account when testing protected address requests; never put passwords/codes into logs or commits.

Regenerate frontend types once the backend containing the new endpoints is running:

```powershell
npm run api:types
```

Use `components['schemas']['LocationOption']`, `AddressCreate`, `AddressPatch` and `AddressData` from the generated schema. Reuse existing `AccountAddress` for returned records; add shared payload aliases to `types/account.ts` where needed. Do not hand-edit generated types or write duplicate response interfaces.

## 2. Know the URLs and response envelope

Use these **browser** URLs with the existing frontend hooks. They automatically forward to the matching `/v1/**` FastAPI path.

| Method | Browser URL | Body | Purpose |
| --- | --- | --- | --- |
| GET | `/api/locations/states` | None | Read state/FCT options; public |
| GET | `/api/locations/local-areas?state=Lagos` | None | Read LGAs for that state; public |
| GET | `/api/account/addresses` | None | Read the signed-in customer's address array |
| POST | `/api/account/addresses` | AddressCreate | Save an address; returns 201 |
| PATCH | `/api/account/addresses/{id}` | AddressPatch | Edit an owned address; returns 200 |
| DELETE | `/api/account/addresses/{id}` | None | Delete an owned address; returns 200 |
| PUT | `/api/account/addresses/{id}/default` | None | Make an owned address default; returns 200 |

The method is lowercase in `execute`. Its endpoint omits the transport's `/api` prefix, for example `execute('post', '/account/addresses', payload)`.

Location success:

```json
{"success":true,"status":200,"message":"States retrieved successfully.","data":[{"label":"Lagos","value":"Lagos"}]}
```

The example is abbreviated; actual state results contain the bundled state/FCT list. Local-area success uses the same option shape and message `Local government areas retrieved successfully.`

Address list data is an **array**, not `data.items`. Create/edit/default data is the saved address object, including `id`, `is_default` and `created_at`. Delete data is `{"deleted":true}`. Use top-level `response.message` for success toasts.

Do not use `/api/countries`, `/api/cities`, the legacy `/api/states` route or old country/city hooks for this integration. The new locations routes are in FastAPI and documented in Swagger.

## 3. Add focused GET hooks

In the existing location hook file, add `useNigerianStates(enabled)` and `useLocalAreas(state, enabled)` using `useApiRead<LocationOption[]>`. Do not change legacy consumers as part of this task.

- State key: `enabled ? '/api/locations/states' : null`.
- LGA key: enabled **and** a selected state → `` `/api/locations/local-areas?state=${encodeURIComponent(state)}` ``; otherwise `null`.
- In the dialog, pass `open` as the enabled flag. Use `response?.data ?? []` for option arrays; GET loading/errors remain owned by SWR.
- In `hooks/use-account-endpoint.ts`, add `accountAddressesKey = '/api/account/addresses'` and `useAccountAddresses()` using `useApiRead<AccountAddress[]>`.
- Use this same address key everywhere so one refresh updates the tab. Keep addresses out of Zustand and copied local state.

## 4. Wire the state/LGA selectors in the existing dialog

- Replace the dialog's direct `NIGERIA_STATES` lookup with the new GET results.
- Render each option using its `label`; submit its exact `value`.
- Keep the selected state in React Hook Form and observe it with the existing `useWatch`.
- When the user changes state, clear `local_area` with `form.setValue`, marking it dirty and validating appropriately. Do not send a previous state's LGA.
- Disable the LGA selector until a state exists and while its options load. Show plain loading text, and use `ApiFeedback` with retry for read failures.
- Opening an editor must restore its saved state and LGA. Do not clear the LGA merely because edit defaults reset or options are still loading.
- Preserve accessible labels, inline errors, refs for first-invalid focus and existing shadcn controls.

## 5. Align React Hook Form/Zod validation

Update `lib/validations/account-address.ts` to match these backend constraints. Validate the selected state/LGA against the successfully loaded options; a failed read is not an empty valid list. The backend remains authoritative.

| Field | Rule |
| --- | --- |
| `label` | Optional, at most 100 characters |
| `recipient_name` | Required, 2–200 characters |
| `phone` | Required; `/^\+?[0-9 ()-]{7,30}$/` |
| `address_line_1` | Required, 5–1000 characters |
| `address_line_2` | Optional, at most 1000 characters |
| `country` | Nigeria only; send on creation, never in PATCH |
| `state` | Required exact state/FCT option, 1–100 characters |
| `local_area` | Required LGA belonging to that state, 1–100 characters |
| `locality` | Optional, at most 150 characters |
| `postal_code` | Optional, at most **20** characters; no lookup or new postal-code regex |
| `delivery_notes` | Optional, at most 1000 characters |
| `is_default` | Boolean accepted by POST only; defaults to false |

Trim text. Form inputs may hold empty strings, but convert blank optional text fields to `null` in payloads. Never send null for required fields. Focus the first invalid field and preserve inputs after a failed save.

## 6. Implement create and edit in the dialog

Import `useApiRequest` directly into the dialog. Use clear handlers such as `handleCreateAddress` and `handleUpdateAddress`; keep method, endpoint and payload visible there. The existing hook handles cookies and fresh CSRF—do not repeat header/token code.

Example POST payload:

```json
{
  "label":"Home",
  "recipient_name":"Ada James",
  "phone":"+2348012345678",
  "address_line_1":"12 Example Street",
  "address_line_2":null,
  "country":"Nigeria",
  "state":"Lagos",
  "local_area":"Ikeja",
  "locality":null,
  "postal_code":null,
  "delivery_notes":null,
  "is_default":false
}
```

- POST creates a new record. Do not send `id`, `created_at`, customer identity or roles.
- PATCH sends only changed editable fields. Include both state and the newly selected LGA when changing state. Send `null` to clear optional text; omit unchanged fields.
- PATCH forbids `country` and `is_default`. For editing, keep the default checkbox non-editable and explain that existing defaults are changed through the address card's separate action. Do not try to unset the only default.
- The first saved address becomes default automatically even when POST sends `is_default:false`. Use the returned record and refreshed list; do not simulate defaults in the browser.
- Disable Save and duplicate submissions while pending. Do not allow dismissal during a pending save.
- On confirmed success, toast the server message, reset/close the dialog, then refresh `accountAddressesKey` through the existing SWR mutate. Handle refresh failure separately, without retrying the save or calling it failed.

## 7. Handle errors using the existing transport

`useApiRequest` throws `ApiError`, which exposes `status`, `code`, `message` and `fieldErrors`.

```json
{"success":false,"status":422,"error":{"code":"VALIDATION_ERROR","message":"The request contains invalid fields.","fieldErrors":{"local_area":["Value error, Choose a local government area belonging to the selected state."]}}}
```

- Map known form-field errors from `error.fieldErrors` to `form.setError`; focus the first invalid field. Show the server's general message through the shared toast.
- POST invalid pairs identify `state` or `local_area`. Merged PATCH validation returns `INVALID_ADDRESS`, with the same field names. GET query failures identify `query.state`; show these as location-read feedback.
- 401 means authentication expired/missing; preserve the existing proxy/session flow. Do not add a component effect that redirects protected pages.
- 403 can mean unverified email or rejected cookie origin/CSRF. 404 means missing/not-owned address. 409 can mean an uninitialized profile. 500/503 are service failures; preserve inputs and offer a deliberate retry.
- Use safe fallback messages only for missing server messages or network failures. Never console-log the customer's address or phone.

## 8. Implement address-tab CRUD

- Fetch with `useAccountAddresses()` inside `ProfileAddressesTab`, replacing its empty/default `addresses` prop as the source of server data.
- Show Loading before the first response. Show read failures using `ApiFeedback`; show a genuine empty state only after a successful empty list. Do not call an error an empty address book.
- Render real records using the current cards. Preserve default-first ordering returned by the server.
- Add opens the existing empty dialog; Edit opens it with that record. Keep existing presentation and short direct parent/child communication; do not add an API-state store.
- Put DELETE and default PUT calls directly in the tab's owning handlers. Use `address.id`, not list position. Both have no request body.
- Reuse `ConfirmDialog` for deletion. Keep it open on failure and prevent repeated confirmation/dismissal while deleting. Close only on success.
- Enable Set default only for non-default records, guard duplicate clicks and toast the returned server message.
- Refresh the shared address key after create/edit/delete/default success. Deleting the default lets the backend pick the oldest remaining address; deleting the last address produces an empty list. Never update historical order shipping snapshots.

## 9. Acceptance checklist before requesting review

- Verify add/edit/list/delete/default with a verified disposable account; confirm another customer's ID cannot be accessed.
- Verify state changes clear LGA, editing preserves the saved pair, failed options requests are recoverable and actual city/town text remains optional locality.
- Verify first/default/last-address behavior, nullable clears, field limits, server messages, duplicate submissions and failed-save input preservation.
- Verify an already successful write is not repeated when refresh fails. Check read errors do not render false empty states.
- Run focused lint, TypeScript and relevant existing regressions. Follow the agreed no-browser-test boundary unless the owner changes it.
- Do not alter checkout, add a country provider, change backend ownership rules, introduce test screens, deploy, commit or push without a separate request.

Backend preparation checks use mocked dependencies and the bundled dataset. They do not prove live Neon ownership/concurrency or deployed behavior. No frontend integration is already complete simply because these APIs and instructions exist.
