# Storefront SEO and analytics setup

Implemented source behavior, 1 December 2026. Deployment, Google stream configuration and live reporting are not verified by this guide. No Google account/property was created and no tracking was activated.

## Safe defaults and launch

The example environment leaves `SITE_URL` empty, `SITE_INDEXABLE=false`, `NEXT_PUBLIC_ANALYTICS_ENABLED=false` and `NEXT_PUBLIC_GA4_MEASUREMENT_ID` empty. Existing environment files are preserved.

Indexing requires all of: a valid HTTPS root `SITE_URL`, explicit `SITE_INDEXABLE=true`, a production build, and a production Vercel environment when hosted there. Preview/development remain noindex. A previously populated `SITE_URL` alone does not publish canonical URLs; canonical emission is tied to the explicit launch flag too.

Before launch, HTTP `X-Robots-Tag` protects all paths even if a child page overrides metadata. Public pages remain crawlable so search engines can read noindex. The sitemap is empty and robots does not advertise it. Noindex is not authentication, an immediate removal guarantee or a substitute for access controls.

At the separately approved launch:

1. Configure the purchased final domain and HTTPS with the host; confirm it serves the intended deployment.
2. Set `SITE_URL=https://your-confirmed-domain.example` and `SITE_INDEXABLE=true` in the production environment. Rebuild/redeploy: metadata, headers and public analytics configuration can be baked into the build.
3. Inspect rendered canonical/OG URLs and HTTP robots headers. Public pages should be indexable; auth, profile, cart, checkout, admin and legacy order-task routes remain noindex.
4. Check `/robots.txt` and `/sitemap.xml`; the Neon catalog sitemap includes FAQ and active products. Check unknown products return 404. Search/filter/sort/pagination variants of shop and New Arrivals stay noindex and canonicalize to their base catalog route.
5. Verify ownership in Search Console, submit the final-domain sitemap and inspect representative URLs. Do not claim indexing or rankings until observed.

## GA4 setup, without paid services

1. In Google Analytics, create/select the FM LUXE GA4 property and web data stream. Set the property currency to NGN and reporting timezone to Africa/Lagos. Use the final website URL when confirmed; no placeholder stream is created by the code.
2. Copy its public `G-...` measurement ID. It is not a secret. Do not add an API secret or server-side Measurement Protocol credential to public environment variables.
3. **Turn off enhanced measurement for this stream before enabling the tag.** This implementation emits page views and commerce events explicitly. Automatic page/history/search/form/outbound events could duplicate measurement or capture inappropriate URLs. Do not install a second GA4/GTM tag, Ads integration or host-injected analytics tag alongside it.
4. Keep Google Signals, advertising personalization and user-provided data collection disabled. Do not enable automatic collection of customer details. Confirm property-level data settings and appropriate privacy notice before activation.
5. Configure `NEXT_PUBLIC_GA4_MEASUREMENT_ID=G-YOURSTREAM` and explicitly set `NEXT_PUBLIC_ANALYTICS_ENABLED=true`, then rebuild/redeploy when activation is approved. Missing, malformed or disabled configuration loads no Google tag and shows no analytics banner.

See [Google ecommerce events](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce) and [basic consent mode](https://developers.google.com/tag-platform/security/concepts/consent-mode). External stream settings are an activation prerequisite, not something the application can verify automatically.

## Consent and privacy behavior

- Analytics starts only after explicit acceptance. Neither the Google script nor pre-consent event queues are created before approval. Rejection sends no consent ping to Google.
- The small shared consent store owns UI controls; `stores/hooks/use-store-analytics.ts` is its component access point. Local storage contains only choice, version and expiry, valid for 180 days. Expired/invalid/blocked persisted state defaults to no consent; a blocked-storage choice still works in memory for that page session.
- The footer opens Analytics preferences. Withdrawal blocks event dispatch immediately, clears pending tag commands and accessible GA cookies, then reloads to stop the loaded script. Session cookies are untouched. Already transmitted data cannot be recalled by browser withdrawal.
- No automatic prompt is shown on auth/admin/account pages. The footer can explicitly reopen preferences where present, without loading Google there. The loaded tag is disabled while navigating to excluded routes.
- Page URLs are reconstructed from approved paths and the current origin, without queries/fragments/referrers. Product paths use `/products/[slug]`; ecommerce `item_id` supplies product identity. No raw search text, identity, email, phone, shipping address, auth code or token is sent.

## Event ownership and interpretation

Owning components call the typed helpers in `lib/analytics/events.ts`. Reads remain in SWR, mutations in their owning handlers, and cart data in the existing cart store. Analytics helpers do not make application API requests or queue missed actions.

| Event | Source and meaning |
| --- | --- |
| `page_view` | Approved public navigation; one per path visit, without automatic GA4 page views. Query-only catalog changes do not create another page view. |
| `view_item_list` | Home/shop/New Arrivals populated grid intersects the viewport after consent/tag readiness. Deduplicated for the list/results during a visit, including SWR refreshes. |
| `select_item` | Product image/name link selected in those lists; independent clicks are independent events. |
| `view_item` | Real product detail rendered; deduplicated by backend product ID for the visit. |
| `view_cart` | Populated cart after hydration; one per cart visit, not every quantity update. |
| `add_to_cart`, `remove_from_cart` | Existing successful cart quantity changes/removal, using only the changed quantity. Disabled product add buttons remain disabled. |

All item IDs come from existing product/cart records. Money is numeric NGN; unavailable prices and derived totals are omitted rather than fabricated as zero. Cart and checkout monetary values come from FastAPI quotes or immutable orders. Quantity-delta events omit calculated totals. List/view tracking is browser measurement, not proof of a purchase.

Sandbox checkout emits begin_checkout, add_shipping_info, add_payment_info and backend-confirmed purchase with checkout_type and the backend order ID as transaction_id. Browser completed-order storage prevents repeated cart removal/purchase emission on normal revisits; clearing storage can remove that local history. No refund event is emitted. Ad blockers, rejected consent and unavailable scripts mean this measurement is necessarily incomplete.

## Verification and handoff

- Run `node --test scripts/test-storefront-seo.mjs scripts/test-storefront-analytics.mjs scripts/test-analytics-impression.mjs` for isolated configuration, payload, deduplication, consent persistence and visibility checks. These do not contact Google or the backend.
- Run focused lint, TypeScript and one build checkpoint. Keep failed external font downloads distinct from code failures.
- After stream activation is separately configured, use Tag Assistant/DebugView to check actual event names/items/currency. Turn debug tooling off afterwards; no permanent debug mode or fake purchases are added here.
- With browser network inspection, verify no Google request before acceptance or after rejection; verify one sanitized page event per navigation and no auth/account/admin events. Check withdrawal, keyboard access and mobile positioning. These live/browser checks remain pending in this delivery.
- Verify real production metadata and indexing only after deployment and final-domain setup. No local test result establishes search visibility or live GA4 reporting.
