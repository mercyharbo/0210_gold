# Order pages: UI handoff

These screens are presentation only. No order is created, retrieved or updated, and no payment is verified.

| Route | Component | Current behavior |
| --- | --- | --- |
| `/order-success` | `components/orders/order-confirmation.tsx` | Confirmation layout, empty receipt, unavailable order fields, shop and tracking links |
| `/payment-status` | `components/orders/payment-status.tsx` | Explicit unverified state, disabled verification button and support links |
| `/track-order` | `components/orders/order-tracking.tsx` | React Hook Form/Zod fields, inline validation and an informational toast; no lookup request |

The tracking timeline is a guide with no active stages. Form drafts remain local and are not persisted. An email or order reference is never placed in the URL. All three routes stay noindex and are excluded from analytics; no checkout or purchase event is emitted.

The retired tracking server action and old route client were removed after checking their consumers. The confirmation route no longer reads Supabase or verifies a Paystack return. Relevant Neon preview redirects were removed, while legacy non-GET submissions remain blocked. Existing checkout and backend payment flows were not integrated or changed.

## Later integration

- Connect reads through focused `useApiRead` hooks and mutations through `useApiRequest` in their owning components, using generated FastAPI contracts.
- Populate the receipt exclusively from an authorized backend order response. Cart contents, URL references and query-string statuses must never establish an order or a successful payment.
- Use the verified Bachs backend outcome for payment state. Add pending, failed and verified-success presentation when the contract is integrated; do not enable retries until backend idempotency behavior is handled.
- Define secure guest order access separately before implementing guest lookup. An order reference and email are currently form presentation, not an approved authentication mechanism.
- Preserve backend totals, account ownership, field errors, server-message feedback and checkout-type/purchase deduplication requirements.

Verification in this delivery is static and automated only. Desktop/mobile appearance, keyboard behavior in a browser, live order tracking and real payment outcomes remain unverified.
