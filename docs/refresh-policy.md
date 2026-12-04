# Client read refresh policy

Implemented locally on 4 December 2026.

All client GET hooks use `hooks/use-api-read.ts`. Its shared SWR policy forces `revalidateOnFocus: false` and `refreshWhenOffline: false`, even if a feature supplies contrary options. Ordinary mounted reads inherit `refreshInterval: 300000` and `refreshWhenHidden: true`. No endpoint enables focus refresh.

Five minutes is an interval requested from the browser, not a delivery guarantee. Browser suspension/timer throttling can delay background checks. Hidden tabs may refresh while online; offline tabs do not poll. Null keys, unmounted resources and closed pages do not continue interval reads. Reconnect, initial requests, filter/page-key changes, manual refresh and explicit post-write invalidation remain enabled under existing SWR behavior. Shared cache deduplication remains intact.

## Protocol exceptions

- CSRF: `useAuthCsrf` sets interval zero and disables mount/focus/reconnect reads. `useApiRequest` obtains a fresh token on demand and attaches it centrally.
- Payment status: `useCheckoutOrder` with explicit polling enabled retains five-second reads for awaiting-payment data. The existing page bounds this to one minute and schedules one additional known-session verification at 12 seconds, without overlap. Explicit polling false sets interval zero after the window; manual checks remain. This exception retains its prior hidden-tab behavior. Ordinary order-confirmation, account-detail and tracking consumers omit the polling argument and inherit five minutes.
- Mutations, bag/checkout quotes, initiation and reconciliation receive no interval or focus polling. Payment checking on admin details is an explicit action only.

## Presentation and safety

Automatic background reads retain existing records and layout, without “Updating” text, changing Refresh labels or automatic refresh-icon animation. Initial absence alone uses matched skeletons. Existing errors and retries remain visible; failed refreshes do not turn loaded records into an empty result. Authorization/missing-resource errors suppress private cached content where required.

Background GETs do not disable form inputs. RHF default values/draft protection remain; delivery dialog state is independent of fetched records. Product price-validation gates and checkout quote/recovery protections remain authoritative. Quote-calculation feedback is intentional and is separate from ordinary background GETs. The payment-confirmation merge still preserves a known paid outcome against stale reads while allowing authoritative review states.

## Verification limits

`scripts/test-refresh-policy.mjs` reads actual hook configuration, checks the exceptions and uses fake timers with a mocked transport lifecycle to exercise interval/visibility/offline/null/unmount decisions. Existing payment-status tests exercise the bounded timer and duplicate-verification behavior. These checks do not simulate a real browser's timer suspension or certify every SWR internal lifecycle. No browser was used; focus switching, hidden-tab timing and visual stability remain owner checks.
