# SDR Website Roadmap

## Phase 1 — Monorepo Scaffold (Implemented)

- `pnpm` + Turborepo monorepo with root Biome and strict TypeScript config.
- Shared `--sdr-*` style foundations (`packages/style`) and CSS Module UI primitives
  (`packages/components`), initially scaffolded together and refactored into separate packages.
- `packages/api-client` typed same-origin `/api/*` client and `ApiError`.
- `apps/marketing` static React + Vite + TanStack Router shell with `wrangler.jsonc`.
- `apps/accounts` dedicated Clerk Auth SPA (`accounts.<domain>`) with origin-allowlisted post-login redirects.
- `apps/dashboard` React + Vite + TanStack Router + TanStack Query + Clerk portal and thin
  Web-standard Hono BFF Worker (`GET /api/health`, Clerk-guarded `GET /api/me`).
- `apps/admin` isolated internal admin portal and thin Web-standard Hono Admin BFF Worker
  (`GET /api/health`, Clerk + admin-guarded `GET /api/admin/me`).

## Phase 2 — Design System Sync & Marketing Site (Implemented)

- Synced Obsidian Dark and Archival Paper Light foundations, four type families and the locked
  `Reference Index Grid` brand mark/favicon from `SDR - Design System` (`118:194`).
  The [shared component library](architecture/design-system.md) includes navigation, forms,
  controls, tables, charts and feedback for reuse as pages are implemented.
- Built multi-page `apps/marketing` (`/`, `/developers`, `/agents`, `/capabilities`, `/access`)
  with shared Studio chrome, Signal-A asymmetric hairline bands, and `VITE_ACCOUNTS_URL` links to
  `apps/accounts`.
- Added `/privacy`, `/terms`, `/cookies`, and `/acceptable-use` from the launch legal policies.
- Implemented [pre-bundled cookieless PostHog analytics](decisions/0017-marketing-posthog-web-sdk.md)
  on `apps/marketing` (`VITE_MARKETING_ANALYTICS`, `persistence: "memory"`, masked inputs,
  `/cookies` opt-out, private email routes excluded). Activation is off by default.

### Waitlist intake (`v0.1`, in progress)

- Implemented the [website-owned signup Worker](decisions/0010-waitlist-intake.md), D1 migration,
  rate limiting and footer integration for [local development](setup/deployment.md#local-waitlist-intake).
- Moved waitlist operations into the [Email Worker](architecture/overview.md#transactional-email).
  Account notifications depend on trusted provisioning events and separate delivery state.
- Added on-demand Turnstile and server-side verification. The local Node adapter uses test
  keys. Replay rejection and production binding checks remain [activation prerequisites](setup/deployment.md#public-activation-prerequisites).
- Added [confirmation receipts and removal](decisions/0011-waitlist-email-and-retention.md),
  local mail previews and internal cleanup operations. Monitored support,
  cleanup during a pause, backup retention and recovery checks remain activation prerequisites.
- Implemented the [email verification API](architecture/overview.md#waitlist-email-verification),
  link expiry, resend limits and pending-request cleanup. The form now asks visitors to check
  their inbox. Signup no longer emits a registration completion event.
- Added `/verify` and `/unsubscribe` with explicit confirmation, responsive verification and
  welcome emails, support links and updated waitlist policies. Only `joined` can emit the
  [version 3 completion event](architecture/data-platform.md#initial-event-contract) with consent.
- Implemented [admin waitlist management](architecture/overview.md#waitlist-administration):
  search, filters, optional invitations to join, verification requests, resends and removal.
  Public signup requires email confirmation only after the abuse checks.
- Added [production controls](setup/deployment.md#waitlist-operating-controls) for same-origin
  requests, scheduled maintenance and independent signup and mail pauses. Intake and delivery
  default to off. Live [activation checks](setup/deployment.md#public-activation-prerequisites) remain open.
- Deployed [staging Marketing and Email](setup/deployment.md#waitlist-staging), migrated D1
  and verified same-origin routing. Configured [account-member Access](setup/deployment-cloudflare.md#protect-staging-with-cloudflare-access)
  and deployed the sender-only Email binding. Manual deployments select a
  [GitHub Environment](setup/deployment-github.md#environment-settings) after preflight.
- Fixed a [Siteverify compatibility failure](setup/waitlist-troubleshooting.md#what-happened-on-2026-12-23)
  identified with staging diagnostics. [Post-deployment evidence](setup/waitlist-readiness.md#staging-after-the-siteverify-fix)
  established a public signup write. The tester confirmed both emails, the verification
  loader, already-confirmed feedback, unsubscribe and re-registration.
- [Paused staging](setup/waitlist-readiness.md#baseline-and-paused-staging-a1-and-a21)
  after the baseline audit. Synthetic private links survived fresh Access login.
  Diagnostics, intake and dispatch were off at the last check. Scheduled cleanup continued.
- Added clearer unavailable feedback, neutral waitlist wording, keyboard navigation and
  motion controls. Offline checks cover abuse prevention, accessibility, bounded retention
  and queue recovery. The [staging checklist](setup/waitlist-readiness.md#controlled-staging-test)
  tracks the deferred lifecycle retest and remaining browser, provider and D1 checks.
- Simplified deployment to a single production environment (`sdr-production`) for the MVP;
  removed `env.staging` Wrangler targets, staging-only runtime branches (`WAITLIST_DIAGNOSTICS`,
  staging Access cookie credentials), and `sdr-staging` CI branches. Staging will be
  reintroduced post-MVP.
- **Public intake remains blocked.** Complete [production acceptance](setup/waitlist-readiness.md#production-activation)
  before opening signup. Public registration requires recipient confirmation, never an
  account or invitation. Connect account completion to removal only after trusted SDR
  provisioning exists.

## Phase 3 — Clerk Auth & Account Profile (In Progress)

- Removed the unreleased `apps/accounts` SPA per [ADR-0015](decisions/0015-shared-authentication.md)
  in favor of `staleco/auth` (`https://auth.staleco.com`, local `http://127.0.0.1:5177`).
- Implemented the responsive Dashboard shell and Overview at `/`. The root `beforeLoad` guard
  sends signed-out users to `staleco/auth` with named `sdr` destinations and verifies Clerk identity
  via `/api/me`. The router and query cache are scoped to the current session. Live cross-subdomain
  handoff still needs verification after `sdr` and `sdr-admin` are enabled in `staleco/auth`'s registry.
- Implemented [Settings and identity summaries](architecture/overview.md#settings-and-identity-management)
  at `/settings` linking profile, provider, security, and session actions to `staleco/auth` `/manage`.
  Verify live Clerk actions, reverification and OAuth returns.
- Wired SDR workspace status, limits, and deletion (`DELETE /internal/accounts/me` →
  `DELETE /api/me` → Settings Danger Zone typed `DELETE` confirmation modal). Active and
  restricted workspace examples use synthetic inputs only in tests.
- Wired `SDR_API` Cloudflare Service Binding (`service: "sdr-api"`, `entrypoint: "SdrInternalApi"`)
  in `apps/dashboard/wrangler.jsonc` and `apps/admin/wrangler.jsonc`, aligned API key scopes to
  `concepts:read`, `mcp:connect`, `sdr:read`, `sdr:write`, and enforced binding checks in Vite and
  `apps/email/scripts/deployment.ts`. Live verification after redeploying `dashboard` and `admin`
  remains open.

### Shared authentication migration

[ADR-0015](decisions/0015-shared-authentication.md) is accepted: `staleco/auth` owns
sign-in and identity management while SDR retains product authorization. The unreleased
`apps/accounts` SPA has been removed.

| Phase | Outcome and dependency |
| --- | --- |
| B1 — Contract review | [v1 contract locked](setup/shared-auth-readiness.md#agreed-v1-navigation-contract): `sdr` (`dashboard`, `settings`, `keys`, `usage`, `device`; `/keys/new` → `keys`, `/auth/device` → `device` + optional normalized `code`) and `sdr-admin` (`home`, `waitlist`, `accounts`), `127.0.0.1` local origins, and `https://auth.staleco.com` in production. |
| B2 — Server verification | [B2.1–B2.4 and offline acceptance verified](setup/shared-auth-readiness.md#offline-acceptance): both Workers require Clerk sessions from one issuer and their own origin, handle JWKS key rotation with bounded retries, abort pending queries on session switches and isolate Marketing waitlist flows. Live revocation delay checks remain open. |
| B3 — Dashboard and Admin | Implemented offline: named `sdr` / `sdr-admin` sign-in links, pathname-only mapping, session isolation, and `https://auth.staleco.com` deployment checks. Live end-to-end verification depends on enabling `sdr` and `sdr-admin` in `staleco/auth`'s runtime registry and confirming the SDR backend contract. |
| B4 — Settings and Marketing | Implemented offline: Settings displays read-only identity/session summaries and links shared edits and device actions to `staleco/auth` `/manage`; Marketing links to `sdr` sign-in while keeping waitlist operations independent of Clerk. |
| B5/B6 — Production verification | Enable `sdr` and `sdr-admin` in `staleco/auth`, set `VITE_ACCOUNTS_URL=https://auth.staleco.com` in `sdr-production`, and verify live Dashboard, Admin (behind Access), and Marketing handoffs. |
| C — Accounts retirement | Complete: unreleased `apps/accounts` SPA, deploy workflow job, and hardening targets removed. |

## Phase 4 — SDR API Keys & Usage Telemetry (In Progress)

- Implemented protected `/keys` and `/keys/new` screens. The dedicated creation page keeps
  configuration and one-time reveal together on desktop and stacks them on narrow screens.
  Filtering, revocation confirmation, creation and copying use synthetic data in tests only.
- Implemented protected `/usage` with 24-hour, 7-day and 30-day reporting windows, surface
  filters, monthly quota and per-key totals. Missing telemetry shows an unavailable state.
- Implemented `packages/api-client` membership, key, device-auth, records, and usage contracts,
  Dashboard BFF handlers (`GET`/`DELETE /api/me`, `/api/keys`, `/api/keys/:id`, `/api/usage`,
  `/api/device-auth/:userCode{,/approve,/deny}`, and `/api/records*`), fail-closed non-active
  portal gating (`waitlisted`, `inactive`, `suspended`), protected `/auth/device` CLI login
  approval, `/records` + `/records/$sdrId` cloud SDR browser/diff/review/delete workspace, and
  session-scoped TanStack Query route wiring on `/`, `/records`, `/records/$sdrId`, `/keys`,
  `/keys/new`, `/usage`, `/settings`, and `/auth/device`. Live `SDR_API` Service Binding
  verification remains open after deployment.
- Implemented opt-in Dashboard analytics and experiment exposure contracts offline
  (`sdr.dashboard.analytics.consent.v1`, `Settings` consent controls behind
  `VITE_DASHBOARD_ANALYTICS="true"`, `QuickConnect` reach/selection events, and
  `POST /api/analytics` BFF relay with opaque HMAC-SHA256 subject IDs). Published the four
  launch legal policies (`/privacy`, `/terms`, `/cookies`, `/acceptable-use`) across Marketing
  and Dashboard Settings; completing final operator legal review, finalizing backend activity
  metrics, and verifying live PostHog activation remain open.

## Phase 5 — Production Hardening (In Progress)

- Security headers, CSP generation (`_headers` via Vite builds for static apps; API security
  headers on Dashboard, Admin, and Email Workers), and offline CI bundle-hygiene auditing
  (`apps/email/scripts/deployment.ts --check-hardening` in `.github/workflows/build.yml`) are
  implemented and tested offline. Re-introducing a dedicated staging environment is explicitly
  deferred until post-MVP; live deployed header checks, custom domains, edge HSTS review, and
  production Cloudflare Workers deployment checklists remain open.
- Verify the [data platform activation checks](architecture/data-platform.md#activation-and-future-expansion)
  before enabling production analytics, including during the waitlist. Review dashboard rollout
  separately. Defer warehouse adoption until reporting needs justify it.
- **Admin domain-scoped email allowlist ([ADR-0016](decisions/0016-admin-domain-email-allowlist.md)):**
  Implemented `ADMIN_EMAILS` (`@staleco.com` only) verified against Clerk custom session token
  claims (`email` + `email_verified: true`) in `packages/bff-auth` and `apps/admin`, replacing
  `ADMIN_USER_IDS`. Configure the Clerk session token claims and `ADMIN_EMAILS` Worker secret
  before redeploying `sdr-admin`.
