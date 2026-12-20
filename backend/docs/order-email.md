# B04 • Transactional order notifications

Apply migration `0021_order_email` before upgrading the API or worker. Email
defaults off. Existing account and staff inboxes continue working independently.
No email goes out merely because someone creates an unpaid order or submits an
email address. Guest and signed-in purchases use the email saved on the order.

| Order event | Customer email | Operations mailbox |
| --- | --- | --- |
| Verified payment | Payment received | New paid order awaiting acceptance |
| Payment exception | None | Payment review |
| Merchant decision | Accepted or declined with refund requested | Declined order needing refund |
| Inspection hold | None | Follow-up required |
| Processing, packaging, shipping, delivery | Corresponding milestone | None |
| Refund processing or verified confirmation | Processing or sent | None |
| Refund manual, failed or review | None | Follow-up required |

The API records one event per order and message type in the same transaction as
the business change. Repeated holds or refund failures of the same type share
one email event. Staff should still monitor the operational queues. Customer
emails contain fixed copy and an order reference only. They confer no guest
access and omit shipping details, tracking numbers, staff notes and payment data.
Existing in-app notifications remain separate. New inbox alerts include paid
orders awaiting acceptance, inspection holds, packaging and refund follow-up.

## Activation and scheduling

1. Keep `ORDER_EMAIL_ENABLED=false` until the owner authorizes external mail.
   No historical backfill runs when enabled. Disabling it pauses both new
   enqueues and worker sends. Stop running workers to finish a shutdown.
2. On the worker only, configure `ORDER_EMAIL_FROM` with a plain verified sender
   address, `ORDER_EMAIL_ADMIN` with one authorized operations mailbox and
   `RESEND_API_KEY` with a sending credential in the secret manager. Never commit
   these values. Verify the sender domain, recipient, data handling and
   [free sending limits](https://resend.com/pricing) first. Keep the account on
   a free plan. A paid order can generate several messages.
3. Set `ORDER_EMAIL_ENABLED=true` on the API and worker. On the intended host,
   run `python -m app.modules.notifications.worker send --limit 10` from the
   backend environment every minute using one trusted scheduler. Each invocation
   handles up to the limit (1–50), with a one-second pause between successes.
   No scheduler or provider account is provisioned. Sleeping hosts can miss runs.
4. Run `python -m app.modules.notifications.worker status` for counts and the
   latest 50 failed or review records. Add `--order ORDER_UUID` for the order's
   history. Run only with trusted backend access. Check nonzero exits, oldest
   queued jobs and remaining provider allowance. No HTTP send or retry endpoint
   is exposed.

## Failure handling

Workers lock one due row at a time with SKIP LOCKED. They commit a two-minute
lease before calling the [email provider](https://resend.com/docs/api-reference/emails/send-email).
Network errors, rate limits, transient provider errors and uncertain responses
retry after 1, 5, 30 and 120 minutes. A crashed worker's lease counts as an
attempt. Lost leases cannot overwrite newer outcomes. A new attempt rechecks
order state and skips obsolete messages. A state change after that check can
still race a provider submission.

Every attempt uses the same per-message [idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys).
The worker stops after five attempts or 23 hours from enqueue, inside the
provider's 24-hour deduplication window. Keep sender and recipient settings
stable while draining a queue. Provider conflicts and exhausted jobs go to
review. Permanent rejection goes to failed. Compare the stored provider ID or
request key (`order/<outbox UUID>`) with provider logs before any manual follow-up.
Do not clear history or blindly resend uncertain messages.

Submitted means the provider accepted a message. Mailbox delivery and bounces
require separate provider checks. History contains timestamps and safe outcome
codes. The downgrade refuses to discard existing queue records. Verification
uses isolated PostgreSQL and mock HTTP responses. Live delivery requires
separate approval.
