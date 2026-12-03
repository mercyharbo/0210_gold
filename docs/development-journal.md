# Development journal

Record meaningful outcomes, not every command. Keep credentials, customer information, private email codes and confidential commercial data out of entries. A local change, commit and deployed result are different evidence.

## Entry template

- Date/timezone and scope:
- Change or decision:
- Evidence: source paths and commit when available; identify uncommitted work.
- Checks and actual outcomes: static / automated / live / historical.
- Limitations, unverified claims and external requirements:
- Next smallest approved action:

## 2026-12-01 — Business baseline and persistent guidance

- Scope: documentation/audit and Monday content review configuration only; source baseline HEAD `702dc71` plus existing local edits.
- Added the baseline matrix, prioritized findings, staged roadmap, future guest checkout/analytics requirements and business confirmation checklist. Extended project instructions without replacing request/state conventions.
- Created the weekly-review process. Private report files are ignored by Git; the process README remains trackable. Git ignore is not encryption or permission to store secrets.
- Static findings: commerce website integration remains unfinished; the provider adapter is sandbox-only; gated legacy confirmation/tracking code remains; canonical-domain/indexing policy, zoom accessibility and measurement need attention. No live production failure or revenue impact was established.
- Automated frontend checks: `node --test scripts/test-login-proxy.mjs scripts/test-profile-proxy.mjs scripts/test-api-read.mjs` — 30 passed; mocked/unit evidence only.
- Automated backend checks: `.\.venv\Scripts\python.exe -m pytest tests/test_catalog.py tests/test_catalog_filters.py tests/test_commerce_contract.py -q -k 'not catalog_admin_rejects and not query_models_envelopes'` from `backend/` — 41 passed, exit 0. Covers isolated pricing, input/filter validation, image signatures, sandbox/signature and OpenAPI contracts; no live database/provider proof.
- Limitation: the initial four-file run (including authentication contracts) stopped progressing after 13 test progress markers and was interrupted. A narrowed three-file run also stalled at an in-process HTTP test after 30 markers and was interrupted. Those runs did not complete; the final passing selection explicitly excludes the two HTTP tests. Authentication/permission HTTP regressions remain unverified in this audit; no cause or production failure is inferred.
- Saved automation `weekly-project-review-and-content-drafts` verified through the app view and persisted configuration: active weekly Monday 09:00 schedule, current-chat destination, prompt explicitly uses Africa/Lagos and first run 7 December 2026. First reporting window: 30 November–6 December. No content has been published or scheduled for publication.
- Documentation validation: source references checked; whitespace diff check passed; dated private review packages are ignored while the process README remains trackable. No application build was run for these documentation-only changes.
- Existing profile/auth/UI changes were preserved. No API/schema/type/environment change, database mutation, payment transaction, browser test, deployment, commit or push was part of this delivery.
- Next recommendation: confirm the domain/indexing policy, then approve the small SEO/zoom batch separately. Guest checkout needs a secure order-access design before implementation; pre-orders/refunds remain separate.

## 2026-12-01 — Storefront SEO and consent-aware analytics

- Approved scope: implement shared SEO/indexing foundations and working catalog/cart analytics; keep search indexing and Google tracking disabled by default. No purchased domain or GA4 stream is configured by this task.
- Added explicit launch controls, domain validation, per-page metadata and query indexing policy, prelaunch empty sitemap, private-page noindex headers/metadata, FAQ launch sitemap coverage and browser zoom support. Existing environment files and unrelated local profile edits were preserved; only the environment example was extended.
- Added optional GA4 loading after acceptance, an accessible consent region/footer preference control, 180-day choice persistence and withdrawal cleanup/reload. Analytics uses shared UI-store facade access, typed item helpers and calls in owning interactions, without changing application request ownership.
- Catalog/list/detail/cart views and actual quantity changes/removal are instrumented with NGN and backend product IDs. Unknown prices are omitted. Queries, referrers and private routes are excluded; product URL segments are replaced with a stable route template.
- No automatic collection before acceptance, no replay of pre-consent activity and no new commerce workflow. Checkout/guest checkout/purchase verification and deduplication remain future integration work; refunds remain separately scoped.
- Added the setup guide and a permanent same-change SEO/accessibility/analytics requirement for future page implementations.
- Verification: new SEO/analytics unit tests and existing proxy/read regressions passed (45 tests), followed by the added visibility-hook test and updated SEO/analytics checks (16 passed). These isolated runs cover 46 distinct tests; they use mocked transport/dependencies and contact neither Google nor the backend.
- Focused changed-source lint and TypeScript (`tsc --noEmit`) passed. The single production build attempt failed because Google Fonts requests for Inter and Geist Mono could not connect; no successful production build is claimed and fonts were not replaced to bypass it. Whitespace diff checks passed.
- Live GA4 DebugView, production SEO, visual/keyboard/mobile checks and tag behavior with a configured real stream remain pending. No browser/UI test, external account creation, deployment, commit or push occurred.

## 2026-12-01 — About page UI

- Replaced the older muted/gold About presentation with the established storefront typography, white background, gray dividers and black/red controls. Added an editorial introduction, existing jewellery images, collection details and working collection/shop/contact links.
- Kept the route thin, composed named server-rendered sections in one feature file, and retained shared About metadata and existing consent-gated page-view tracking. Added no endpoint, state, custom CSS, dependency or business-history/authenticity claim.
- Source checks: semantic section headings, image descriptions/sizes, mobile-first grids, keyboard-focus inheritance, reduced-motion hover treatment and files below 200 lines. Focused lint, TypeScript and whitespace diff checks passed.
- Limitations: Meere could not be reached through web/reference-browser tools, so exact comparison against its About page remains unverified. The Impeccable context launcher was unavailable; existing source and assets supplied context. No local browser/UI test was run, respecting the existing testing boundary. The preceding build was blocked by Google font downloads; it was not repeated for this scoped UI change.

## 2026-12-01 — 0210 Gold branding, footer and profile tabs

- Renamed display branding across storefront/auth/admin copy, metadata, structured data, analytics item branding, backend defaults and OpenAPI examples. Regenerated OpenAPI types from the local schema, without running an API server or making external requests.
- Preserved payment idempotency prefixes/references, cookies, browser-storage keys, identifiers, domains and credentials. Existing uncommitted About/home/catalog changes were preserved.
- Prepared migration `0007_store_brand`: lock the singleton settings row and change only the exact original default name, preserving custom names and all other setting values. No remote migration or provider configuration was applied. `docs/branding-update.md` lists deployment APP_NAME overrides and the Neon email application name to update separately.
- Kept the newsletter popup available regardless of account state and changed its button label to Join the newsletter. Per the user's correction, the footer brand is plain text in the original inherited font/weight, with content-width alignment; no SVG or image. Removed extra brand padding and the forced full-screen footer height.
- Profile tabs use the existing line variant, suppress its decorative pseudo-element locally, retain only bottom/mobile and left/desktop active borders, preserve keyboard focus/scroll snap/selection behavior and use the existing scrollbar-hide utility. Shared Tabs primitives were not changed.
- Frontend branding/newsletter/indicator checks and existing SEO/analytics regressions passed (19 tests); changed-source lint and TypeScript passed. Focused backend migration/default, catalog and commerce contract tests passed: 29 passed, one existing HTTP permission test deselected. No browser/UI tests or build retry was performed; the prior Google Fonts build limitation remains unverified here.
- An initial backend run stalled at a direct asynchronous health check after five passing migration/default checks and was interrupted. That extra test was removed; this task does not change event-loop behavior or claim successful HTTP health verification.

## 2026-12-02 — Wishlist branch integration

- Integrated `feature/wishlist-endpoint` at `5dc8282` into main, preserving main's newer profile sections, private metadata, analytics, shared read hooks, generated-contract aliases, automatic backend forwarding and package-manager configuration.
- Kept the product-detail wishlist button and nullable API response message. Removed the incoming page-scanning hook, render-time state updates, duplicated confirmed membership and direct cache-internal inspection. No new endpoints, dependencies or stores were added.
- The owning button uses existing account/wishlist reads and direct PUT/DELETE mutation handlers, a red saved heart, accessible guest/login/loading behavior, server-message feedback and a duplicate-submit guard. Successful writes refresh only wishlist resources; refresh/read failures never repeat the write or report it as failed.
- The approved existing membership limit remains: only the shared first 100 saved products are checked. Larger-wishlist membership is not claimed to work; no pagination scanner or backend membership endpoint was introduced.
- Checks: 39 mocked component/proxy/read tests passed, changed-file lint passed, TypeScript passed and the merge diff was checked for unrelated reversions. No real account, backend data, browser/UI test, broad build, push or deployment was involved.
- The automatic safety review initially blocked bulk conflict resolution. The initial working tree was verified clean, conflicted main-side blobs were verified against pre-merge HEAD and the affected files were backed up outside the repository before the reviewed resolution succeeded.

## 2026-12-02 — Product gallery controls

- Moved previous/next image buttons to the vertical middle of the main image while keeping the counter at bottom center. The overlay does not intercept swipes outside the buttons; thumbnails, disabled boundaries and reduced-motion behavior are unchanged.
- Verification: scoped lint and whitespace checks only; no browser/UI tests, API changes or build rerun for this positioning change.

## 2026-12-02 — Address API readiness and junior handoff

- Added public `/v1/locations/states` and `/v1/locations/local-areas?state=...` using the existing bundled Nigerian dataset, exact address values and alphabetic ordering. No country provider, external lookup, schema migration or geographic-data edit was introduced.
- Added explicit location response/query models, public security documentation, server messages and 422 field-error examples. Address create/merged-edit validation now identifies invalid state and LGA fields individually while preserving the accepted pairs and all existing address limits.
- Added success messages and corrected address CRUD Swagger examples, limits, cookie/CSRF headers, ownership/default rules and failure statuses. Address ownership/default service logic and historical order snapshots were not changed.
- Wrote `docs/junior-address-integration.md` with literal frontend steps, exact routes/payloads, generated-type names, GET/mutation ownership, validation limits, default-address handling, server feedback and CRUD acceptance checks.
- Verification: 23 new location/address HTTP/model/OpenAPI tests passed against in-process ASGI and mocked dependencies. All bundled state/LGA options passed address validation. Existing authentication/permission and commerce contract regressions passed (20 tests); 43 total passed. TestClient emitted a dependency deprecation warning; no dependency was changed to address it.
- Database ownership/default concurrency tests were not run: the existing harness creates a disposable schema on remote Neon rather than using an available dedicated local test database. No remote customer data or production configuration was accessed or mutated. Live deployment verification remains pending.
- The dialog and its size, frontend validation, read hooks, generated frontend types and address-tab wiring are untouched for the junior developer. No browser/UI test, frontend build, commit, push or deployment occurred. Whitespace/scope checks passed.

## 2026-12-02 — About story and CEO editorial imagery

- Reworked About into a readable single column: introduction, landscape hero, three text sections, four-image gallery and closing support links. Visible narrative is 456 words, with no invented founding story, sourcing claims or product guarantees. Removed the About still-life section while preserving its shared asset and other consumers.
- Following the user's composition correction, replaced the initially generated single-person hero with one continuous landscape studio scene showing the same CEO in three jewellery-modeling poses. Added separate necklace, earring, hands and seated portraits. Original reference photos remain unchanged and outside public assets.
- Saved five quality-90 JPEG web exports under public/images/about, retaining native PNG masters separately. Actual output is 1672x941 for the hero and 1086x1448 for each portrait: below the requested native 2K, without upscaling or relabeling. See docs/about-editorial-images.md for master mapping and prompt directions.
- Visually inspected generated compositions, jewellery and hands. Synthetic likeness, tattoo/dress details and styling can vary; exact identity fidelity remains subject to owner review. Editorial jewellery does not establish product availability. Full image compositions are preserved by intrinsic dimensions and h-auto, with a one-column mobile/two-column desktop gallery.
- Preserved shared metadata/indexing protections and the existing consent-gated About page-view mapping. Updated the description; added no analytics event, request, dependency or backend change.
- Verification: focused ESLint and TypeScript passed; narrative length, section order, five assets, unchanged shared-image consumers, feature-file lengths below 200 and whitespace diff checks passed. No browser/UI tests, build rerun, deployment, commit or push.

## 2026-12-02 — Order confirmation, payment status and tracking UI

- Replaced legacy order-success and tracking pages with the existing storefront visual language: General Sans, white/gray surfaces, red accents, rectangular controls and responsive layouts. Added /payment-status. Routes remain thin; all new feature files are below 200 lines.
- Confirmation shows an empty receipt layout rather than fabricated items, addresses or totals. Payment status remains explicitly unverified with its check button disabled. The tracking form uses local React Hook Form/Zod validation, accessible inline errors and existing informational toast feedback; values are retained and no request is made. The delivery timeline is an inactive explanatory guide.
- Removed the unused legacy tracking client/action and the confirmation route's Supabase/Paystack verification-and-update path. Allowed UI-only GET/HEAD access through the existing Neon route guard without preview redirects; kept legacy mutations blocked. No backend, API integration, account authorization changes or payment activation occurred.
- Added private metadata and launch HTTP noindex coverage for payment-status, preserving noindex on all three pages. Verified all three are excluded by the analytics route mapping; no purchase or checkout event was introduced. Documented future secure guest access and verified Bachs integration in docs/order-pages-ui.md.
- Verification: scoped ESLint and TypeScript passed. Twenty-eight mocked proxy, permission, SEO and analytics regressions passed, including three new order-page boundary tests. Static checks covered labels/error associations, first-invalid focus configuration, mobile-first layout classes, links, no legacy request consumers and file lengths. Browser/visual/keyboard checks and real order/payment behavior remain unverified; no browser/UI tests or external account/payment calls were performed. Existing About edits and assets were preserved.
- Production build attempt finished unsuccessfully: next/font could not fetch Inter and Geist Mono from fonts.googleapis.com. This is an external font/network limitation; no successful production build or deployed behavior is claimed. Fonts were not changed to bypass it. No commit or push was made.

## 2026-12-02 — Contact, FAQ and CEO homepage editorial

- Refreshed Contact and FAQ in the existing storefront typography, white/gray surfaces and black/red controls. Kept routes thin, feature files below 200 lines and used Tailwind typography/sizing presets rather than arbitrary pixel values.
- Contact now uses readStoreSettings from the existing server-only FastAPI catalog infrastructure instead of the old provider-dependent settings action. Configured details and direct email/phone/WhatsApp links are preserved; blank details are omitted and an unavailable/empty state leaves the page usable. No new endpoint or request wrapper was added.
- Added labelled name, email, subject and message controls in a disabled fieldset, with a disabled non-submit button and visible direct-contact instructions. This is static form presentation, with no drafts, submission handler, Resend setup, credentials or requests.
- Grouped eight FAQs around jewellery, choosing a piece, prices/availability and order support. Visible answers and FAQPage structured data use one content source, without unverified delivery promises, refund rules or authenticity claims.
- Generated the CEO editorial using original photos for identity. Following the user's correction, the final image is landscape with a modest opaque high-neck, long-sleeved dress, monochrome treatment and selectively coloured gold jewellery. Removed unwanted baked-in text through one targeted image edit. Original photos and PNG masters remain unchanged/outside public assets; only the final JPEG is used on the site.
- Actual final image size is 1672x941, below requested native 2K. The default banner preserves the full landscape image, uses a clear light navigation area and places copy below it on mobile/in the left half on desktop. Uploaded administrator banner images, text and links remain authoritative; the older shared editorial asset is preserved. See docs/homepage-editorial-image.md for prompt, master mapping and likeness limitations.
- Preserved shared public metadata/indexing safeguards and existing consent-gated Contact/FAQ page-view mapping; no new analytics events, tags or form-submission measurement. No backend, API contract, dependency, remote configuration, deployment, commit or push changes.
- Verification: scoped lint and TypeScript passed; 19 existing SEO, analytics and storefront state regressions passed. Static review covered disabled submission, labels, settings fallback, shared FAQ content/JSON escaping, responsive layout classes, full-image sizing and preserved asset consumers. Browser/device, visual contrast and keyboard interaction remain unverified; no browser/UI tests were run.
- Production build attempt failed while fetching Inter and Geist Mono from fonts.googleapis.com, matching the existing external font/network limitation. No successful production build or deployment is claimed; fonts were not changed to bypass it. Final hero class adjustment passed scoped lint.

## 2026-12-02 — Restore original homepage hero and profile pose

- Restored the pre-change hero's exact fluid heading scale, white text, description width, white CTA, 110svh/120svh cover frame and sticky full-viewport bottom-aligned content. Removed the editorial-only layout branch, top padding, narrower column and mobile copy-below-image layout. Preserved descriptive handlers, keyboard slider controls, reduced-motion behavior, existing data reads and configured banner content.
- Retained the original sizing values as a narrow, explicitly requested design-restoration exception to the usual preference for Tailwind presets. Source comparison against HEAD confirmed the prior frame heights, heading sizing, sticky composition, description width, CTA spacing/colour and overlay values are present again.
- Generated a landscape CEO portrait using her original photos for identity and the original model image for the profile pose and hand/jewellery placement. Reframed once to leave the upper light-gray navigation area clear. Following the owner's latest correction, removed the high-neck top and matched the original open blazer neckline. Kept grayscale treatment and selectively coloured gold jewellery, with no text or interface baked into the image.
- Replaced only public/images/hero-ceo-editorial.jpg with the final quality-90 export (1672x941, 117615 bytes). Native PNG remains outside public assets; originals and older shared editorial assets are preserved. Updated docs/homepage-editorial-image.md with the final prompt, master path and current presentation. Native output remains below requested 2K; exact likeness is subject to owner judgment.
- Existing Contact and FAQ work was left untouched. No API, header, state-store, indexing or analytics change was introduced. Nineteen existing storefront-state, SEO and analytics regressions passed; TypeScript and whitespace checks passed. No browser/UI tests, repeat production build, deployment, commit or push were performed. Device crops, rendered contrast and scroll motion remain unverified in a browser.
- Scoped hero ESLint also passed.

## 2026-12-02 — Profile address CRUD integration

- Scope: uncommitted frontend work on `feature/profile-addresses` from `2a03277`, following `docs/junior-address-integration.md`. No backend, checkout, proxy, dependency, analytics or indexing change.
- Regenerated `types/api-schema.d.ts` from the repository's FastAPI application. Its paths and component schemas matched the deployed OpenAPI document. `LocationOption` now comes from the generated schema.
- Added focused state/FCT, local government area and address reads. The address dialog owns POST/PATCH; the addresses tab owns DELETE and default PUT, and refreshes the shared address key separately from each confirmed write. Extracted `profile-address-card.tsx` to keep the tab below 200 lines; the dialog stays in one file as requested.
- Aligned form limits with the backend. Blank optional text is sent as null; PATCH sends changed fields only and never country or is_default. State/LGA are checked against each option list that loaded; FastAPI remains authoritative.
- Checks: scoped ESLint had no errors (two existing warnings in `profile-preferences-tab.tsx`). The production build passed, including TypeScript. Standalone `tsc` reported only a stale generated `.next/dev` reference to a removed auth route. Thirty-nine existing frontend regressions passed, as did the existing backend location and address contract tests. A temporary script confirmed the payload builders' output is accepted by the backend Pydantic models. Public location reads were observed on a local backend.
- Not verified: browser, keyboard and visual behaviour; authenticated add/edit/delete/default requests; cross-customer ownership; and deployed behaviour. No address was created or changed.
- Next: run the guide's acceptance checklist with a disposable verified account once the owner approves browser testing.

## 2026-12-03 — Address save button disabled by location reads

- Scope: uncommitted fix in `components/profile/profile-address-dialog.tsx`. Save was disabled whenever a selected state's option lists were pending or failed, including edits that did not change location. It is now disabled only while saving, and saved state/LGA values stay visible while lists load. Both fields remain required.
- Evidence: reproduced and rechecked by running the dialog in a temporary simulated DOM with mocked requests, outside the repository. A Render cold start was observed at about 44 seconds against the proxy's 30-second limit; this is a likely trigger, not a confirmed cause of the reported browser behaviour.
- Not verified: real browser behaviour and authenticated saves. New addresses still need both location lists to load.

## 2026-12-03 — Address form validation feedback and phone cleanup

- Scope: uncommitted changes to the address dialog and `lib/validations/account-address.ts`. Client-side validation failures now also show a short toast. Phone values drop invisible formatting characters and normalize whitespace before validation; the accepted pattern is unchanged.
- Audit evidence: Render accepted the `http://localhost:4000` origin and rejected `http://127.0.0.1:4000`, `http://localhost:3000` and `https://fm-luxe.vercel.app` on the CSRF read. Address create/edit services worked on a temporary in-memory database without PostgreSQL locking or the partial unique index.
- Not verified: the cause of the reported save failure, authenticated saves against Render, and browser behaviour.
- Follow-up: Save address is black once every required field has a value and gray before that. It remains a clickable submit button in both states; no click handler was added because the form's submit handler owns the request.

## 2026-12-03 — Repository lint errors

- Scope: uncommitted, owner-requested fix for 21 existing ESLint errors in admin orders/reviews, legacy product/review reads, cart/checkout stores and two test scripts. Replaced `any` with specific types or `unknown` guards, renamed test-local `module` variables, and moved the cart's hydration flag to `useSyncExternalStore`. No intended behaviour, request, checkout flow or payment change.
- Checks: `pnpm lint` reports 0 errors and 8 existing unused-variable warnings; TypeScript and 56 existing frontend regressions passed.
- Not verified: cart persistence after refresh and the affected admin screens in a browser.

## 2026-12-03 — Remaining lint warnings

- Scope: uncommitted fix for eight unused-variable warnings. The preferences tab now shows its read's loading and error states, with retry, and no longer logs preference data. Unused names were removed from homepage collections, legacy product reviews and the Paystack helper. The legacy shop material filter, which had no control to change it, was removed.
- Checks: `pnpm lint` reported no errors or warnings; TypeScript, 63 existing frontend regressions and the production build passed.
- Not verified: browser behaviour. Preference selection and saving remain unconnected.
