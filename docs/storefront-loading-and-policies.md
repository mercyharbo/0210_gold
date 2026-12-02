# Privacy, shipping and storefront fallbacks

Implemented December 2, 2026. This is a frontend presentation change, with no backend, contract, payment, delivery or email activation.

## Policies

- `/privacy-policy` describes current account/profile and wishlist handling, authentication, browser cart storage, necessary cookies and consent-gated analytics. It distinguishes unfinished address, checkout, contact and newsletter website features from active processing. The verified 180-day period applies to the locally stored analytics consent preference, not provider data retention.
- Privacy wording considers the official [NDPC GAID guidance](https://ndpc.gov.ng/wp-content/uploads/2025/03/NDP-ACT-GAID-2025-MARCH-20TH.pdf) and [NDPC rights-request information](https://forms.ndpc.gov.ng/dsar-request/). Search-indexed official excerpts were available; full PDF access had been inaccessible during planning. No complete legal-text review or compliance certification is claimed.
- `/shipping-information` is contact-first. It publishes no unconfirmed destination coverage, price, free-shipping threshold, courier or deadline. It explains recipient details, dispatch communication, delays, unsuccessful delivery and item concerns, and clearly identifies website checkout/tracking as unconnected.
- Owner review remains necessary for controller/trading details, provider arrangements and transfers, processing-specific lawful-basis assessments, actual retention schedules, rights-request handling and delivery operations. No DPO, return address, processing deadline or automated deletion process was invented.
- Both pages use the existing policy article layout, actual revision date, metadata/indexing safeguards, launch sitemap branches and consent-gated page views. Footer links were added without changing unrelated destinations. No new analytics event or transport was added.

## Route coverage

Every route below now owns loading and error entrypoints. Shared skeleton components are limited to meaningful matching layouts; there is no universal skeleton/configuration system.

| Route | Loading layout |
| --- | --- |
| `/` | Existing hero proportions, three product sections, two collection sections, editorial |
| `/shop`, `/new-arrivals` | Preserved catalog heading, toolbar, grid and pagination shapes |
| `/categories` | Preserved collection tiles; added busy semantics |
| `/products/[slug]` | Breadcrumb, gallery, thumbnails and product controls |
| `/profile` | Horizontal/mobile or vertical/desktop account navigation and information fields |
| `/cart` | Bag heading, item rows and summary |
| `/checkout` | Shipping/payment controls and summary |
| `/about` | Introduction, landscape image, three text sections and portrait gallery |
| `/contact` | Introduction, contact information and message-form columns |
| `/faq` | Introduction, four accordion groups and support section |
| `/order-success` | Confirmation heading, metadata strip, receipt and delivery column |
| `/payment-status` | Status panel and support column |
| `/track-order` | Tracking form and four-stage delivery guide |
| `/terms-and-conditions`, `/return-policy`, `/privacy-policy`, `/shipping-information` | Shared single-column policy article |

There is no loading skeleton for the 404 screen. Auth and admin routes are unchanged. Static pages only show route skeletons if navigation suspends; no artificial delay or fetch was added. A loading file does not catch suspension in the layout above it.

## Client reads and recovery

- Cart and checkout use their route skeletons during initial local-cart hydration. Profile uses its skeleton only without a restored profile; wishlist and preference reads have matching section skeletons.
- Homepage product and collection sections show placeholders only before initial data is available. Existing data stays rendered during background revalidation/failure; safe server read messages remain visible with SWR `mutate` retry.
- Expected read errors use `ApiFeedback`. Unexpected route errors use page-specific safe copy and the installed Next.js `unstable_retry` callback; raw exceptions are not displayed or logged. Route retries do not resubmit mutations.
- The storefront root error boundary handles page descendants. The application root fallback's outdated `reset` prop was corrected for failures that bubble above the storefront boundary. These fallbacks contain no nested main landmark within the storefront layout.
- Skeletons use shadcn placeholders, one accessible loading announcement, busy semantics, hidden decorative shapes and reduced-motion classes. They perform no requests or analytics calls. The actual homepage hero and its explicitly restored sizing/motion are unchanged.

## Verification limits

Focused mocked checks cover all 18 route entries, safe retry callbacks, initial versus stale home/profile reads, collection refresh failures, sitemap inclusion, consent gates and existing read/cache behaviour. Static review covers structure and responsive classes; it does not establish a pixel-perfect visual match or accessibility conformance. No browser/UI test, live account/payment request, deployment, commit or push is part of this delivery.
