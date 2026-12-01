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
