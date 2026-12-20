# B03 security and abuse prevention

Install backend dependencies from pyproject.toml, including a Pillow build with JPEG, WebP, PNG and AVIF support. Apply Alembic through `0018_auth_limits` before deploying the API. All workers must use the same database and AUTH_SESSION_ENCRYPTION_KEY. The migration creates one temporary-counter table and an expiry index. Downgrading drops the counters. No customer, payment or catalogue records change.

## Request budgets

These are initial operating choices. Review them during B05 using measured traffic. PostgreSQL enforces the following separate ten-minute budgets per normalised email across all workers. A valid submission consumes an attempt even if the provider later rejects it. The fixed window starts on first use. Blocked retries do not extend it.

| Action | Attempts |
| --- | ---: |
| Login | 10 |
| Signup | 5 |
| Request verification or reset code | 3 per purpose |
| Confirm verification or password reset | 6 per purpose |

Only keyed digests, counts and expiration times enter the counter table. New windows opportunistically remove up to 50 expired rows. Expired counters stop applying even when cleanup has not run. Changing the session key also resets the effective counters. These limits can temporarily affect the account owner. Login and recovery have separate budgets.

For versioned API traffic each worker additionally allows 1,200 reads, 120 authentication writes and 300 other writes per server-resolved peer per minute in separate buckets. Worker restarts reset these counters. The bounded table resets each minute. New buckets are refused when its 32,768 slots are full. OPTIONS and the signed Bachs callback are excluded. The callback retains its 256 KiB streaming cap, signature checks and event deduplication. Other JSON requests have a 1 MiB read cap. Uploads go directly to storage.

Local 429 responses have Retry-After in seconds. AUTH_RATE_LIMITED for the shared counter recommends a conservative 600 seconds. RATE_LIMITED indicates a peer limit. Provider responses may have different waiting rules. Avoid automatic credential retries. Oversized JSON returns 413 REQUEST_TOO_LARGE.

At deployment, confirm which address FastAPI sees. The app never parses arbitrary forwarding headers as trusted identities. Restrict server proxy trust to the actual infrastructure. A website proxy may share one budget among many customers. Verify the deployed path, set edge controls and measure aggregate traffic before launch. These controls do not establish distributed traffic capacity.

## Session, staff and media checks

The API rechecks local expiry and revocation under a row lock after the identity provider responds. Existing session rotation, CSRF, verified identity and database permission checks remain. Only super administrators can change roles or grants, with self and super administrator targets protected. Private and credential-bearing API responses use no-store and no-referrer.

The original uploader must still have write permission for the stored media kind. Completion reads the staged object conditionally, checks its length, signature and declared format, then decodes one still frame of at most 16 million pixels. Decoder work runs off the event loop with one decode at a time per process. The immutable copy must match the validated ETag. Existing byte limits apply. The original file is preserved, including any metadata. This is not a malware scan. Verify conditional reads and copies on the configured storage service in B06.

Security logs include operation names and denial statuses, rate-limit groups, and access changes by role and grant count. They omit credentials, submitted values and account identifiers. Treat these as operational events. They cannot identify who performed a historical change. Keep access logs and exception traces at upstream services free of sensitive values too.

## Verification

Run the [local PostgreSQL suite](reliability.md) with the tests directory. Relevant tests include test_auth_limits_db, test_request_limits, test_upload_validation, test_authentication_security and test_admin_access. Identity and storage transports are simulated. Confirm hosted proxy behaviour, provider limits, storage and migrations separately under B06.

Design references include OWASP guidance for [authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [file uploads](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) and [logging](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).
