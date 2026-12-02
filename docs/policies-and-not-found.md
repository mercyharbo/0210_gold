# Policies and not-found pages

Implemented December 2, 2026. Public policy pages use the shared storefront layout, local General Sans and the existing metadata/indexing rules.

## Initial business decisions

- `/terms-and-conditions` covers website use, product details, NGN pricing, orders/payment confirmation where available, delivery information, cancellations, content ownership and customer support.
- `/return-policy` uses the owner's selected contact-first approach. No fixed voluntary return window, refund-processing deadline, return address or invented legal business credentials are published.
- Change-of-mind arrangements beyond statutory rights are discussed before agreeing a return. Conditions do not override remedies for faulty, damaged, incorrect or misdescribed items; missing packaging or photographs do not automatically extinguish rights.
- Both pages link to Contact for current support details and to each other. Footer links were added without changing unrelated destinations or the footer structure.
- These are customer-facing policy pages, not new cancellation, return, exchange or refund APIs. No payment or refund operation was activated.

## Research and owner review

The wording was checked against the official [FCCPC consumer rights guidance](https://fccpc.gov.ng/consumers/consumer-rights-responsibilities/rights-responsibilities/), accessed December 2, 2026. Attempts to open the full FCCPA PDFs on the Commission and Tribunal websites were inaccessible through the research tool; no complete statutory-text review is claimed. The policy avoids blanket refund exclusions and does not claim that static copy establishes legal compliance or that operational remedies have been end-to-end verified.

Before commercial launch, the owner should review the legal trading identity, operating/support details, actual order-acceptance communications, delivery arrangements and ability to fulfil return/remedy obligations. Any voluntary return window, category-specific conditions, return address, collection costs or processing commitments need explicit confirmation before being added. Later revisions must not retrospectively remove rights from existing purchases.

## 404 behaviour

- Root unmatched routes use a standalone branded screen without a catalog/settings dependency. Storefront `notFound()` cases reuse its content inside the existing storefront header/footer.
- Shared content is a section; the root boundary provides its own main landmark, while the storefront boundary uses the layout's existing main. No nested main or duplicated storefront shell was added.
- Both boundaries set noindex and clear inherited canonicals; Next also inserts noindex for `notFound()`. Neither 404 route is in the sitemap.
- The installed Next.js documentation specifies 404 for non-streamed not-found responses and potentially 200 after streaming has begun. A mock confirms missing products call `notFound()` while upstream failures remain errors. This does not prove a deployed HTTP status.
- Local HTTP probes could not connect to port 4000 because no development server was listening. A first sandboxed probe was blocked at the socket boundary; a subsequent approved read-only probe reported connection refused. Live unmatched-route and missing-product status checks remain pending. No server was started or stopped.

## SEO and analytics

Policy canonicals and launch indexing use the shared opt-in controls. Before launch, both remain noindex and the sitemap stays empty. Both policy routes are included in both existing launch sitemap branches. Their page views use the existing consent-gated analytics utility, with no new event or tag. Arbitrary unmatched paths are not added to the analytics map or reported as raw URLs; no custom 404 event was introduced.

Browser/mobile/keyboard interaction and rendered appearance have not been tested in this delivery. Automated checks use mocked dependencies and no real customer/payment operations.
