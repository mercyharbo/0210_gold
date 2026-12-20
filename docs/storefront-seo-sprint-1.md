# 0210 Gold storefront SEO · Sprint 1

## Scope and score

Six of eight checks now pass locally (75%). Two passed at baseline b5204cd (25%). Each check carries one point. The two deployment checks stay open until observed. This measures this sprint only. It cannot estimate rankings, sales or completion of the wider AI course.

| Check | Baseline | Current evidence |
| --- | --- | --- |
| Launch flag, valid domain and preview protection | Pass | Local metadata and header tests pass |
| Private and missing pages excluded | Pass | Private routes, both 404 boundaries and product lookup tests pass |
| Public collection URLs with specific titles | Gap | Home, menu, collections and product links now reach /categories/[slug]. Empty and filtered results remain noindex |
| Shop and collection pagination | Gap | Rendered next link, disabled first-page previous button and separate page-two canonical tested |
| Sitemap coverage | Gap | Uses storefront catalogue reads and lists each populated category once across pages |
| Product claims | Gap | No internal ID as SKU, assumed manufacturer or physical-stock guess. Offers limited to available fixed prices without gold options |
| Live crawl and structured data | Pending | Verify launch domain, response headers, rendered pages, sitemap and search tools |
| Real customer journey | Pending | Reconcile consented events with verified orders before diagnosing payment or acquisition |

## Implementation decisions

- A broad search for gold bracelets should land on the bracelet collection. A specific piece belongs at /products/[slug]. Keep the existing shop filters for browsing. Link an educational comparison to each relevant collection only when suitable inventory exists. Avoid manufacturing separate karat pages for empty selections.
- Preserve the existing category heading and description fields, fallback copy and accessible navigation. See [Google's pagination guidance](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading) for why each page needs a link and its own URL. The storefront uses [Next.js metadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata).
- Variable gold options need verified variant prices and URLs. Omitting an offer may limit rich result eligibility. Review [Google's product snippet guidance](https://developers.google.com/search/docs/appearance/structured-data/product-snippet) before implementing variant markup. Check supplier availability against the storefront once the frontend contract is updated.
- Collection analytics use a generic route template. The existing consent gate remains in place. No new tags or environment changes.

## Remaining work in order

1. The local production build returned HTTP 200 for a missing collection with a Page not found title and prelaunch noindex. Investigate the streamed response and verify missing-page exclusion with launch settings. Verify a populated collection on phone and desktop, keyboard navigation, clear filters, browser back, product links, and a missing slug against a running catalogue. Check whether New Arrivals should be curated because it currently uses the same default query as Shop.
2. After the owner confirms the launch domain and indexing decision, verify live robots.txt, sitemap.xml, canonical host, noindex headers and private exclusions. Inspect a collection and product in Search Console and check product markup in Rich Results Test. Record actual indexed URLs and mobile performance separately.
3. Measure article click, item view, add to cart, checkout, shipping, payment attempt and verified purchase for the same period and cohort. Separate guest and signed-in journeys. Deduplicate purchases by transaction ID. Compare provider confirmations, backend orders and consented events before assigning a cause. No production transaction data was used in this sprint.
