# Login request example

The login route renders `components/auth/login-form.tsx`. The form owns validation and both sign-in handlers.

## Follow one password request

1. React Hook Form validates email/password using the shared login schema.
2. The form calls `passwordRequest.execute('post', '/auth/login', values)`.
   The method, path and payload remain visible in its submit handler.
3. `useApiRequest` obtains fresh CSRF through the focused SWR auth read and attaches
   `X-CSRF-Token` automatically. Concurrent protocol reads share one promise; each
   mutation still owns its own loading/errors. Features do not repeat header setup.
4. The existing transport prefixes `/api` and includes cookies automatically.
5. The automatic Next.js proxy forwards the request to FastAPI `/v1/auth/login`.
   No Neon client, SQL call or Supabase action runs in the login page.
6. FastAPI validates credentials, initializes the profile and returns an HttpOnly
   session cookie. Next.js preserves every `Set-Cookie` header separately.
7. The form validates the returned role, resets UI selections and calls
   `window.location.replace`: admin/super_admin → `/admin/categories`; customer → `/`.
   This single full navigation starts with the new cookie and fresh in-memory SWR
   caches. Do not await SWR cleanup or call `router.refresh()` on the login page.

`proxy.ts` independently checks `/login` sessions with FastAPI. An authenticated
visitor is redirected by role. Invalid cookies allow the login UI to render;
service failures show a safe message. Admin layouts and FastAPI still validate
permissions: a browser cookie or client-side redirect never grants admin access.

## Errors and ownership

- Field values and validation stay in React Hook Form. Field errors render using
  shadcn `FieldError`, with the first invalid input focused.
- The form shows server errors beside the affected method and uses the existing toast system. Login callback messages are limited to known outcomes. Unknown callback errors use a fixed fallback.
- The account limit allows ten validated password attempts per normalized email in a ten-minute window. A blocked attempt leaves the original deadline intact. The shared peer budget can also pause both sign-in methods.
- For HTTP 429, the proxy preserves a positive integer Retry-After value in seconds. The form counts down from that deadline, announces availability once and never resubmits automatically. A provider may omit the duration. In that case only the server message is shown. No countdown or credentials are persisted.
- A failed CSRF refresh stops the mutation even when SWR has a previous token. A new attempt requests a fresh token.
- Each `useApiRequest` owns its own POST lifecycle. Both login buttons are disabled
  while either flow runs; a local submission lock also prevents rapid duplicates.
- Failed requests preserve the entered values. After success, inputs remain locked
  and the button shows “Redirecting...” until the new document loads.
- Credentials, codes and tokens are never saved in Zustand or localStorage.
- Genuine local UI state, such as password visibility, remains local.

## Google and local setup

Use **http://localhost:4100**, consistently rather than mixing it with 127.0.0.1.
Start FastAPI with `npm run dev:backend` and Next.js with `npm run dev:auth`.
In the server-only backend environment:

```dotenv
AUTH_FRONTEND_URL=http://localhost:4100
AUTH_PUBLIC_API_URL=http://localhost:4100/api
AUTH_SUCCESS_PATH=/login
```

The login and signup forms call `/auth/google/start`; the shared hook
handles CSRF. The browser visits the returned authorization URL. Google returns through
Neon to `/api/v1/auth/google/callback`, which is explicitly proxied to FastAPI.
FastAPI sets the session and returns to `/login`; Next.js proxy selects the role's
destination. Callback failures redirect to a fixed safe login error, without
forwarding verifier values or provider messages. Google's provider callback remains
the configured Neon callback, not the Next.js callback.

Sign-out in the existing admin control uses `/auth/logout` with fresh CSRF, clears
private caches/UI state and returns to login.

## Signup and verification handoff

The signup form sends only name, email and password. The website trims the
name and email. Passwords are preserved exactly. The website and FastAPI require
8–128 characters, uppercase and lowercase English letters, a digit and a
non-space special character. This rule applies to new registrations.

Registration allows five validated attempts per normalized email per ten
minutes. Verification code requests have a separate three-request limit over
the same duration. The shared peer budget may also pause Google sign-in.
The form follows Retry-After when supplied and never retries automatically.

After accepted registration with next_action=verify_email, the form clears
the credentials and requests a verification code. A failed code request can
be retried without repeating registration. An accepted code request with
next_action=none opens /verify-email. The form passes only the email in memory
and clears the handoff when the verification page mounts. A reload or direct
visit allows entering the email again. No code or password enters the URL.

Run `node --test scripts/test-signup.mjs` for the signup checks.

## Verify email

POST /api/auth/email-verification/confirm with the email and a six-digit
string, including any leading zeros. Only accepted=true with next_action=sign_in
opens /login. Verification creates no session. INVALID_CODE and CODE_EXPIRED
leave the code editable and focus the field.

POST /api/auth/email-verification/request with the email alone. Acceptance
with next_action=none clears the previous code. This generic response protects
account privacy and does not guarantee delivery. A failed resend preserves input.

Per email, the backend permits six confirmations and three code requests per
600 seconds in separate windows. The signup code request counts toward the
request limit. AUTH_RATE_LIMITED pauses the affected action. RATE_LIMITED
pauses both. Countdown timers use Retry-After seconds when provided. There
is no automatic retry or guessed provider cooldown.

Run `node --test scripts/test-email-verification.mjs` for verification checks.

## Forgot password

POST /api/auth/password-reset/request with the trimmed email only. The shared
request hook handles CSRF. A successful response with accepted=true and
next_action=none opens /change-password without putting the address in the URL.
The response does not confirm an account exists or that a message was delivered.
Customers with a code can open /change-password directly.

The backend allows three reset requests per email per 600 seconds. A local
AUTH_RATE_LIMITED response pauses requests for that address. RATE_LIMITED
applies across addresses. Both use Retry-After seconds when provided. A
provider rejection without a delay shows its message without a countdown.
The form never retries automatically. Password confirmation has its own limit.

Run `node --test scripts/test-forgot-password.mjs` for recovery form checks.

## Change password after recovery

POST /api/auth/password-reset/confirm with the email, six-digit code as a
string and new password. Confirmation stays in the form. The password follows
the signup rules and is preserved exactly. Six attempts per email are allowed
per 600 seconds. Respect Retry-After when present. INVALID_CODE and CODE_EXPIRED
focus the code field. A new code can be requested at /forgot-password.

The provider validates the code and changes the password. FastAPI then revokes
the account's backend sessions and expires the session and CSRF cookies when
they belong to that account. Only accepted=true with next_action=sign_in
completes the form. Clear sensitive inputs and private caches and sign in again.
Provider changes and database revocation are separate operations. A 503 with
SESSION_REVOCATION_UNCONFIRMED requires support follow-up to check sign-out.
Do not automatically repeat the reset.

Run `node --test scripts/test-change-password.mjs` for form checks.

## Related flows

Signup, email verification and password recovery now use FastAPI with the shared
request hook. Signup sends name/email/password, explicitly requests an email code,
and navigates to verification; verification then sends the customer to login.
The shared credentials form was removed completely.

Existing and future `useApiRequest` mutations receive CSRF automatically. Follow
the page's visible method/path/payload pattern; do not hide feature writes in SWR
hooks or stores. No catalog forms were rewritten as part of login.

The generated `types/api-schema.d.ts` comes from FastAPI OpenAPI. Small aliases in
`types/authentication.ts` reference those schemas; do not hand-edit generated types.
Run `node --test scripts/test-login-proxy.mjs scripts/test-login-feedback.mjs` for login regression checks.

## Adding another API integration

Call the backend path without `/v1` in the owning component. For example:

```ts
await execute('put', `/account/wishlist/${product.id}`)
```

The transport adds `/api`; the proxy forwards `/api/account/wishlist/{id}` to
FastAPI `/v1/account/wishlist/{id}`. GET hooks use full `/api/**` keys as before.
All seven HTTP methods are forwarded. There is no per-endpoint registration or
frontend public/protected API registry; FastAPI validates methods, payloads,
identifiers, authentication and permissions. Its 401/403/404/405 responses pass through.

The fixed server-only `BACKEND_URL`, mutation origin checks, CSRF headers, session
cookies, separate `Set-Cookie` headers, no-store policy and timeouts remain in place.
Unsafe URL paths are rejected. Existing `/api/v1/auth/google/callback` and legacy
`/identity/me` and `/identity/bootstrap` names remain compatible. No auth SDK
fallback or legacy catch-all dispatcher runs for forwarded requests.

Idempotency headers are forwarded for order/payment integrations. Bachs webhooks
still go directly to FastAPI; provider callbacks are not browser-origin requests.
Existing dedicated local routes, such as `/api/states`, remain separate.
