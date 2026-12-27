# Shared authentication readiness

**B1–B4 implemented offline · `apps/accounts` removed (2026-12-26).**
[ADR-0015](../decisions/0015-shared-authentication.md) is accepted. Because `apps/accounts`
was unreleased (`v0.0.0`) and `staleco/auth` is live at `https://auth.staleco.com`,
`apps/accounts` has been removed from `SDR-website` and Dashboard, Admin, and Marketing
emit `staleco/auth`'s v1 named-return and `/manage` URLs. This checklist tracks SDR's side
of the [shared authentication integration](../roadmap.md#shared-authentication-migration).

B1 originally reviewed SDR Website `acf2fb3` against `staleco/auth` `8bea16d`. On
2026-12-26 the v1 integration contract was finalized against the operational `staleco/auth`
runtime (`apps/account`).

## Current integration

| Surface | What SDR uses today | Remaining live dependency |
| --- | --- | --- |
| [Dashboard](../../apps/dashboard/src/lib/accounts-url.ts) | The [route guard](../../apps/dashboard/src/lib/session.ts) maps pathnames to named `sdr` sign-in destinations (`dashboard`, `settings`, `keys`, `usage`, `device`; `/keys/new` → `keys`, `/auth/device` → `device` with optional validated `XXXX-XXXX` `code`). [Settings](../../apps/dashboard/src/settings/Settings.tsx) and [Security](../../apps/dashboard/src/settings/Security.tsx) display read-only identity/session summaries and link edits and device management to `staleco/auth` `/manage`. | Enable `sdr` in `staleco/auth`'s runtime registry and verify live sign-in, `/manage` returns, and session revocation. |
| [Admin](../../apps/admin/src/lib/accounts-url.ts) | Sign-in maps `/`, `/waitlist`, and `/accounts` to named `sdr-admin` destinations (`home`, `waitlist`, `accounts`); sign-out targets neutral `/sign-in`. The [guard](../../apps/admin/src/lib/session.ts) compares `/api/admin/me` with the current user and checks the role. | Enable `sdr-admin` in `staleco/auth`'s runtime registry and verify Access + server privilege checks live. |
| [Marketing](../../apps/marketing/src/lib/accounts-url.ts) | Optional sign-in links emit `<authOrigin>/sign-in?product=sdr&destination=dashboard`; root portal links target `<authOrigin>`. Marketing remains static and Clerk-free. | Confirm `VITE_ACCOUNTS_URL` in `sdr-production` before enabling public sign-in links. |
| [Dashboard BFF](../../apps/dashboard/src/worker/index.ts) and [Admin BFF](../../apps/admin/src/worker/index.ts) | Both enforce [issuer, origin and session checks](../architecture/bff-api.md#protected-browser-requests) and return non-cacheable identity responses. Admin also enforces `ADMIN_EMAILS` (`@staleco.com` verified email claim). | Confirm live `CLERK_ISSUER`, `DASHBOARD_ORIGIN`, `ADMIN_ORIGIN`, Clerk `email`/`email_verified` session claims, and initial/refreshed sessions. |

The [shared verifier](../../packages/bff-auth/src/index.ts) pins `@clerk/backend` 3.41.0.
The [lockfile](../../pnpm-lock.yaml) resolves `@clerk/clerk-react` 5.61.3 for the browser.
The Workers require [both Clerk keys](deployment.md#local-commands), disable backend SDK
telemetry and use Clerk's signing-key endpoint (JWKS) rather than a pinned public key.
Keep SDR builds independent of the Auth checkout. Local dev standardizes on `127.0.0.1`
(`5173` Marketing, `5175` Dashboard, `5176` Admin, `5177` `staleco/auth`).

## Agreed v1 navigation contract

Production origins are `https://auth.staleco.com` (Auth), `https://dashboard.sdr.staleco.com`
(`sdr`, public surface), `https://admin.sdr.staleco.com` (`sdr-admin`, privileged), and
`https://sdr.staleco.com` (Marketing). Local dev origins use `http://127.0.0.1:5177` (Auth),
`http://127.0.0.1:5175` (`sdr`), `http://127.0.0.1:5176` (`sdr-admin`), and
`http://127.0.0.1:5173` (Marketing).

| Starting point | Auth entry | Product and destination | Return path |
| --- | --- | --- | --- |
| Dashboard home, unknown paths, or Marketing sign-in | `/sign-in` | `sdr` → `dashboard` | `/` |
| Dashboard Settings | `/sign-in` | `sdr` → `settings` | `/settings` |
| Dashboard `/keys` or `/keys/new` | `/sign-in` | `sdr` → `keys` | `/keys` |
| Dashboard `/usage` | `/sign-in` | `sdr` → `usage` | `/usage` |
| Dashboard `/auth/device` (optional `?code=XXXX-XXXX`) | `/sign-in` | `sdr` → `device` (optional normalized `code`) | `/auth/device` (with `?code=XXXX-XXXX` when valid) |
| Edit identity, providers, or sessions | `/manage` | `sdr` → `settings` (`view`, `theme`) | Explicit link to `/settings` after editing |
| Admin `/`, `/waitlist`, or `/accounts` | `/sign-in` | `sdr-admin` → `home`, `waitlist`, or `accounts` | `/`, `/waitlist`, or `/accounts` on Admin only |
| Sign-out or standalone registration | `/sign-in` or `/sign-up` | None | Stay in Auth. Admin has no registration or management return. |

- [x] **`/keys/new` handling:** signed-out visits to `/keys/new` map to `sdr` → `keys` (`/keys`); no separate `keys-new` destination is registered.
- [x] **Pathname-only mapping:** legacy `#keys` and `#usage` URL hash forwarding was dropped; Dashboard maps recognized pathnames only and never forwards raw paths, query strings, or fragments.
- [x] **Settings views:** `profile`, `security`, `emails`, `providers`, `password`, `mfa`, and `sessions` match `staleco/auth`'s `ManagementView`. `github` and `google` map to `providers`. Local device revocation in Dashboard was replaced by a read-only active sessions summary linking to `/manage?view=sessions&product=sdr&destination=settings&theme=<theme>`.
- [x] **Admin destinations:** `sdr-admin` uses `home` (`/`), `waitlist` (`/waitlist`), and `accounts` (`/accounts`).
- [ ] **`staleco/auth` registry wiring:** register and enable `sdr` and `sdr-admin` for `local` and `production` in `staleco/auth` (currently booting with an empty default registry).

## Session and account decisions

- [ ] **BFF owners:** approve one trusted instance per environment and the exact
  [Worker settings](deployment-cloudflare.md#prepare-authentication-and-routing).
  The verifier assumes a direct Clerk Frontend API, matching key modes and no proxy
  or satellite. Only the destination app's origin is accepted as `azp`. Verify this
  across sign-in and refresh before enabling traffic. No audience is currently defined;
  require and check `aud` if the agreed contract adds one.
- [ ] **SDR backend:** associate accounts with provider, trusted instance and verified
  subject. A session ID scopes temporary state. [GET /api/me](../architecture/bff-api.md#get-apime)
  currently proves identity only. Agree on explicit enrollment and a trusted backend caller
  before releasing product data. Enforce membership, status, operation and resource ownership
  server-side. Never infer access, agreement, subscription or consent from sign-in.
- [ ] **Security and product owners:** specify maximum revocation delay including clock
  skew, recent-factor requirements and authoritative status checks for reads, writes and
  Admin separately. Block affected operations when required freshness cannot be established.
  Agree on sign-out scope, device revocation and the distinction between leaving SDR and
  closing a shared identity. Proposed starting bounds before B2.4.2 enforcement: 60-second
  token lifetime plus 5-second clock skew for Dashboard identity; authoritative session checks
  and reverification for sensitive Dashboard actions and Admin operations; fail closed when
  verification is unavailable; controlled overlap for planned key rotation and immediate
  key removal on compromise.
- [ ] **Migration owner:** inventory existing associations before any issuer change.
  Resolve duplicates with an approved mapping, assess password and MFA continuity, reapprove
  admin IDs and plan reauthentication. Never merge by email, import waitlist members as
  accounts, promote test identities or accept both issuers as a fallback.

## Offline acceptance

Use synthetic fixtures and mocked providers in SDR. A passing adapter test establishes
how the Worker handles a Clerk result. It cannot establish token validity or live handoff.

- [x] **B2.1 · 2026-12-23:** 21 Dashboard and 28 Admin tests passed. The
  [Dashboard](../../apps/dashboard/src/worker/index.test.ts) and
  [Admin](../../apps/admin/src/worker/index.test.ts) entrypoint tests mock Clerk and
  exercise the Worker through HTTP requests. They cover matching IDs, optional status,
  denial of incomplete and pending sessions, `no-store`, sanitized failures and isolation
  of the private binding. The original Admin request still undergoes command validation.
- [x] **B2.2 · 2026-12-23:** 29 Dashboard and 29 Admin tests passed in Node. Both
  entrypoints require session tokens and omit exchange credentials. The
  [Dashboard SDK tests](../../apps/dashboard/src/worker/clerk-compatibility.test.ts)
  use an ephemeral 3072-bit RSA key and a local JWKS response. The real SDK accepts
  cookie and bearer sessions and rejects expired or pending sessions, invalid
  signatures and JWT templates. A separate `jwtKey` test verifies pinned-key support.
  Both Worker bundles built successfully. Execution on Cloudflare and compatibility
  with live browser sessions still require [controlled staging](#controlled-staging).
- [x] **B2.3 · 2026-12-23:** 29 [verifier](../../packages/bff-auth/src/index.test.ts),
  41 Dashboard, 35 Admin and 30 deployment tests passed offline. Signed fixtures
  cover missing and wrong `iss` and `azp`, another environment, expiry and future
  activation. The Workers reject ambiguous credentials and unexpected hosts with `401`
  before private operations. Admin still checks the current write origin separately.
  [Deployment checks](../../apps/email/scripts/environments.test.ts) require the issuer
  and each app's origin binding. They cannot attest to the values stored in Cloudflare.
- [x] **B2.4 (offline) · 2026-12-24:** 19 [SDK compatibility tests](../../apps/dashboard/src/worker/clerk-compatibility.test.ts),
  30 [verifier tests](../../packages/bff-auth/src/index.test.ts),
  24 [Admin entrypoint tests](../../apps/admin/src/worker/index.test.ts), 17 [Dashboard app tests](../../apps/dashboard/src/DashboardApp.test.tsx)
  and 10 [Admin app tests](../../apps/admin/src/AdminApp.test.tsx) passed offline.
  Tests cover overlapping-key JWKS rotation, 5-minute cache expiry, rejection of retired or unknown keys,
  empty/malformed JWKS responses and network errors, bounded 5-attempt JWKS retries on `503`,
  bounded Dashboard client retries on `503` (zero Admin retries), sanitized verifier rejections before
  body reads or private calls, and `401`/`403` denial on expired, revoked or pending sessions and missing privilege.
  Measuring actual revocation delay and implementing approved B2.4.2 runtime enforcement remain open.
- [x] **B3 & B4 link contracts & `apps/accounts` removal · 2026-12-26:** [Dashboard URL tests](../../apps/dashboard/src/lib/accounts-url.test.ts),
  [Dashboard app tests](../../apps/dashboard/src/DashboardApp.test.tsx),
  [Admin URL tests](../../apps/admin/src/lib/accounts-url.test.ts),
  [Admin app tests](../../apps/admin/src/AdminApp.test.tsx),
  [Marketing URL tests](../../apps/marketing/src/lib/accounts-url.test.ts),
  [Marketing access tests](../../apps/marketing/src/routes/access.test.tsx), and
  [deployment checks](../../apps/email/scripts/environments.test.ts) verify `staleco/auth` named returns
  (`sdr` and `sdr-admin`), `/manage` links with `github`/`google` mapped to `providers`,
  read-only Dashboard session summaries, `https://auth.staleco.com` production build checks,
  and clean removal of the unreleased `apps/accounts` SPA.
- [x] **Pending session replacement & Admin writes · 2026-12-24:** [Dashboard](../../apps/dashboard/src/DashboardApp.test.tsx)
  and [Admin](../../apps/admin/src/AdminApp.test.tsx) abort in-flight verification and waitlist queries
  when a session is replaced—including for the same user—clearing search and form inputs and rejecting
  mismatched subjects. [Admin waitlist route tests](../../apps/admin/src/worker/waitlist.test.ts)
  enforce same-origin requests across all five endpoints and forward only the server-derived actor.
- [x] **Deployment checks & Marketing independence · 2026-12-24:** 31 [deployment checks](../../apps/email/scripts/environments.test.ts)
  reject mixed origins, invalid keys, incorrect `WAITLIST_ADMIN` bindings and mismatched D1 databases;
  30 [waitlist flow tests](../../apps/marketing/src/routes/waitlist.test.tsx) ([verify](../../apps/marketing/src/routes/verify.test.tsx),
  [unsubscribe](../../apps/marketing/src/routes/unsubscribe.test.tsx)) confirm signup, confirmation
  and removal succeed when sign-in is unavailable in production.

## Controlled staging

Live checks require separate authorization. Record dates, reviewed revisions, configuration
references, expected outcomes and pass/fail results only. Keep identities, credentials,
links, form data and authentication activity out of logs and analytics.

- [ ] **Before provisioning:** confirm the Auth runtime has passed standalone acceptance.
  Review `auth.staleco.com` and `clerk.staleco.com` as proposed production hosts, including
  apex trust and the hosted Account Portal conflict. Select an isolated staging site and
  Clerk instance. Another subdomain of `staleco.com` does not create a separate browser site.
  Keep existing waitlist hosts, Email and D1 in place.
- [ ] **Before routing:** reconcile [build validation](../../apps/email/scripts/deployment.ts),
  [GitHub Environment inputs](deployment-github.md#staging-sign-in-settings) and
  [Cloudflare configuration](deployment-cloudflare.md#stage-authentication). Current checks
  pin `VITE_ACCOUNTS_URL` to `https://accounts.staging.sdr.staleco.com`. Change callers and
  validation together. Match browser keys to the approved issuer and server trust settings.
  Verify DNS, TLS, allowed hosts, OAuth callbacks, Worker secrets and rollback ownership.
  Keep `workers.dev`, preview URLs and sensitive request logging disabled.
- [ ] **Dashboard first:** test deep links, existing users from another product, absent and
  suspended memberships, sign-out, reverification, account switching and restored tabs.
  With two browser clients, check initial and refreshed authorized parties, cookie scope,
  expiry and revocation against policy. Deny unapproved siblings and cross-environment use.
  Do not copy cookies, widen their scope or transfer tokens in URLs.
- [ ] **Admin next:** require hostname-wide Access before routing. Test fresh and expired
  Access sessions, independent Clerk and privilege denial, then approved operations through
  the [staging waitlist binding](waitlist-readiness.md#staging-authentication).
- [ ] **Marketing last:** check optional sign-in and the no-access experience. Confirm
  private waitlist links never enter Auth. Follow the separate
  [waitlist controls](waitlist-readiness.md#controlled-staging-test) for any live sends.

## Production and retirement

- [ ] **B6:** agree on support, monitoring, the observation window and a rollback owner.
  Record a verified baseline of client builds, registry, provider, verifier and SDR policy.
  Rehearse recovery. The current [deployment choices](deployment-github.md#deployment-choices)
  are staging-only for authentication apps. Require a reviewed production workflow and
  explicit activation approval. Deploy SDR only by manual dispatch from the current default
  branch, coordinating matching revisions with Auth.
- [ ] **Rollback rehearsal:** on mismatch, stop new entry and disable affected returns. Restore only a verified
  combination of clients, registry, issuer, verifier and policy. If none exists, keep entry
  closed. An Accounts checkout is not a deployed fallback. Reconcile new associations and
  enrollments without erasing identities or restoring privileges automatically.
- [ ] **Phase C:** after the observation window, verify old clients, callbacks and recovery
  paths no longer depend on Accounts. Demonstrate rollback without it. Obtain separate
  approval to retire the SPA, deployment settings and obsolete trust entries.
