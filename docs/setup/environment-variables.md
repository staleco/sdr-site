# Environment Variables Reference

Consolidated reference for every build-time variable, Cloudflare Worker variable/secret, binding,
and CI deployment secret in **SDR Website** (`@staleco/sdr-web`). For step-by-step setup and
runbooks, see the [Deployment Guide](deployment.md), [Cloudflare setup](deployment-cloudflare.md),
and [GitHub Actions deployment](deployment-github.md).

## Where variables live

| Location | Scope | What belongs here |
| --- | --- | --- |
| Root `.env.local` (git-ignored) | Local dev (`pnpm dev`) | Public `VITE_*` browser variables shared by all apps; copy from [`.env.example`](../../.env.example). |
| `apps/<app>/.dev.vars` (git-ignored) | Local dev Workers / Node BFF | Server-only secrets (`CLERK_SECRET_KEY`, `ADMIN_EMAILS`, etc.) for `dashboard`, `admin`, or `email`. |
| GitHub Environment `sdr-production` | CI production builds & deploys | `VITE_*` build variables (**Variables**) and Cloudflare deploy credentials (**Secrets**) read by [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml). |
| Cloudflare Worker settings | Production runtime | Runtime secrets and dashboard-managed variables for `sdr-dashboard`, `sdr-admin`, and `sdr-email`. Workers with `"keep_vars": true` (`sdr-email`, `sdr-dashboard`) preserve dashboard-managed vars across deploys. |

> **Security rule:** Never prefix secrets (`CLERK_SECRET_KEY`, `ADMIN_EMAILS`, `TURNSTILE_SECRET`,
> `ANALYTICS_ID_SECRET`, `CLOUDFLARE_API_TOKEN`) with `VITE_`. Everything prefixed with `VITE_` is
> public and compiled into client bundles.

---

## Public build-time variables (`VITE_*`)

Vite evaluates `VITE_*` variables at build time (and in local `pnpm dev`). Turborepo cache inputs
are declared in each workspace's `turbo.json`.

| Variable | Apps | Default | Production source | Purpose |
| --- | --- | --- | --- | --- |
| `VITE_AUTH_ENABLED` | Marketing, Dashboard (SPA + BFF) | Off (`false`) | `sdr-production` var (defaults to `false`) | Single pre-launch switch. Must be `"true"` to show Marketing `Sign In`/Accounts buttons, mount Clerk in Dashboard, and unlock protected Dashboard `/api/*` routes. Leaves Admin unaffected. |
| `VITE_ACCOUNTS_URL` | Marketing, Dashboard, Admin | Dev: `http://127.0.0.1:5177`; Prod: unset | `sdr-production` var (`https://auth.staleco.com`) | Shared `staleco/auth` origin. Required HTTPS origin for Dashboard and Admin production builds; used by Marketing only when `VITE_AUTH_ENABLED="true"`. |
| `VITE_MARKETING_URL` | Dashboard | Dev: `http://127.0.0.1:5173`; Prod: unset | `sdr-production` var (`https://sdr.staleco.com`) | Marketing origin used for Dashboard documentation (`/docs` fallback), legal links, and pre-launch waitlist (`/#waitlist`) links. Required for Dashboard production builds. |
| `VITE_DOCS_URL` | Marketing, Dashboard | Unset (Marketing falls back to `/capabilities`; Dashboard falls back to `/docs`) | `sdr-production` var (`https://sdr.staleco.com/docs`) | Optional external or path documentation URL for Marketing `DOCS ↗` / `Explore Docs` and Dashboard documentation links. |
| `VITE_CLERK_PUBLISHABLE_KEY` | Dashboard, Admin | Unset | `sdr-production` var (`pk_live_...` / `pk_test_...`) | Public Clerk publishable key. Required for Dashboard and Admin builds; also used by `securityHeadersPlugin` to derive the Clerk FAPI origin in `_headers` CSP. |
| `VITE_WAITLIST_ORIGIN` | Marketing | Dev: `http://localhost:5173` / `127.0.0.1:5173`; Prod: unset | Fixed in `deploy.yml` (`https://sdr.staleco.com`) | Exact HTTPS origin required by the Marketing waitlist client before requesting challenges or submitting waitlist actions. |
| `VITE_WAITLIST_INTAKE` | Marketing | Off (`false`) | `sdr-production` var (defaults to `false`) | Enables the browser Turnstile widget and `/waitlist/signup` submission in Marketing (and adds Cloudflare Turnstile to Marketing CSP). Must match `WAITLIST_INTAKE` on `sdr-email`. |
| `VITE_TURNSTILE_SITE_KEY` | Marketing | Dev: Turnstile dummy key (`1x00000000000000000000AA`); Prod: unset | `sdr-production` var | Public Cloudflare Turnstile site key for waitlist signup. Production builds reject dummy test keys. |
| `VITE_MARKETING_ANALYTICS` | Marketing | Off (`false`) | `sdr-production` var (defaults to `false`) | Enables pre-bundled cookieless `posthog-js` analytics (autocapture, heatmaps, masked replay, surveys) on public Marketing pages with `/cookies` opt-out (off by default). |
| `VITE_POSTHOG_PROJECT_TOKEN` | Marketing | Unset | `sdr-production` var (optional) | Public PostHog project token (`phc_...`) used when `VITE_MARKETING_ANALYTICS="true"`. |
| `VITE_POSTHOG_REGION` | Marketing | Unset | `sdr-production` var (`us`) | PostHog ingestion region (`eu` or `us`) used when `VITE_MARKETING_ANALYTICS="true"`; also updates Marketing CSP (`connect-src`, `worker-src`, `style-src-elem`). |
| `VITE_DASHBOARD_ANALYTICS` | Dashboard | Off (`false`) | `sdr-production` var (defaults to `false`) | Enables opt-in Dashboard analytics consent controls in Settings and `POST /api/analytics` calls (paired with `DASHBOARD_ANALYTICS` on `sdr-dashboard`). |

---

## Cloudflare Worker variables & secrets

### Dashboard BFF — `sdr-dashboard` ([`apps/dashboard/wrangler.jsonc`](../../apps/dashboard/wrangler.jsonc))

| Name | Type | Required | Purpose |
| --- | --- | --- | --- |
| `CLERK_SECRET_KEY` | Secret | Yes | Server-side Clerk session verification (`sk_live_...` / `sk_test_...`). |
| `CLERK_PUBLISHABLE_KEY` | Secret | Yes | Clerk publishable key paired with `CLERK_SECRET_KEY` for `@clerk/backend`. |
| `CLERK_ISSUER` | Secret | Yes | Exact Clerk Frontend API issuer origin (no trailing slash, e.g. `https://clerk.example.test`). |
| `DASHBOARD_ORIGIN` | Secret | Yes | Exact trusted Dashboard origin (`https://dashboard.sdr.staleco.com`; local `http://127.0.0.1:5175`) enforced as the session `azp` claim. |
| `DASHBOARD_ANALYTICS` | Var | Optional (default off) | Set `"true"` to enable the server-side `POST /api/analytics` PostHog relay. |
| `POSTHOG_REGION` | Var | If analytics on | PostHog ingestion region (`eu` or `us`). |
| `POSTHOG_PROJECT_TOKEN` | Secret | If analytics on | PostHog project token (`phc_...`) for the Dashboard BFF relay. |
| `ANALYTICS_ID_SECRET` | Secret | If analytics on | HMAC-SHA256 secret used to derive opaque analytics subject IDs from Clerk user IDs. |

- **Declared bindings:** `SDR_API` Service Binding (`service: "sdr-api"`, `entrypoint: "SdrInternalApi"`).
- **Pre-launch gate:** Compiled into the Worker from `VITE_AUTH_ENABLED` (no separate Worker env var).

### Admin BFF — `sdr-admin` ([`apps/admin/wrangler.jsonc`](../../apps/admin/wrangler.jsonc))

| Name | Type | Required | Purpose |
| --- | --- | --- | --- |
| `CLERK_SECRET_KEY` | Secret | Yes | Server-side Clerk session verification. |
| `CLERK_PUBLISHABLE_KEY` | Secret | Yes | Clerk publishable key paired with `CLERK_SECRET_KEY`. |
| `CLERK_ISSUER` | Secret | Yes | Exact Clerk Frontend API issuer origin (no trailing slash). |
| `ADMIN_ORIGIN` | Secret | Yes | Exact trusted Admin origin (`https://admin.sdr.staleco.com`; local `http://127.0.0.1:5176`) enforced as the session `azp` claim. |
| `ADMIN_EMAILS` | Secret | Yes | Comma-separated allowlist of verified `@staleco.com` admin email addresses ([ADR-0016](../decisions/0016-admin-domain-email-allowlist.md)). |

- **Declared bindings:** `WAITLIST_ADMIN` Service Binding (`service: "sdr-email"`, `entrypoint: "WaitlistAdmin"`) and `SDR_API` Service Binding (`service: "sdr-api"`, `entrypoint: "SdrInternalApi"`).

### Waitlist & Email — `sdr-email` ([`apps/email/wrangler.jsonc`](../../apps/email/wrangler.jsonc))

| Name | Type | Required | Purpose |
| --- | --- | --- | --- |
| `EMAIL_FROM` | Var (`wrangler.jsonc`) | Yes | Sender address (`no-reply@sdr.staleco.com`). |
| `TURNSTILE_SECRET` | Secret | Yes | Cloudflare Turnstile secret key verified server-side on every public waitlist signup. |
| `WAITLIST_ORIGIN` | Var (Cloudflare dashboard) | Yes | Exact HTTPS Marketing origin (`https://sdr.staleco.com`) used for origin checks and verification/unsubscribe email links. |
| `TURNSTILE_HOSTNAMES` | Var (Cloudflare dashboard) | Yes | Comma-separated expected Turnstile hostnames (e.g. `sdr.staleco.com`). |
| `WAITLIST_INTAKE` | Var (Cloudflare dashboard) | Optional (default off) | Set `"true"` to accept public `/waitlist/signup` writes. Verification, unsubscribe, and cleanup continue while off. |
| `WAITLIST_DISPATCH` | Var (Cloudflare dashboard) | Optional (default off) | Set `"true"` to send queued verification, invitation, and welcome emails on the 1-minute cron schedule. |

- **Declared bindings:** `WAITLIST_DB` (D1 `sdr-waitlist`), `EMAIL` (Cloudflare Email Sending, sender restricted to `no-reply@sdr.staleco.com`), and `SIGNUP_LIMIT` (Rate Limiter, 10 requests / 60s).

---

## CI deployment secrets & local tooling

| Name | Location | Purpose |
| --- | --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | GitHub `sdr-production` secret | Cloudflare account ID passed only to the `wrangler deploy` step in [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml). |
| `CLOUDFLARE_API_TOKEN` | GitHub `sdr-production` secret | Account-scoped Cloudflare deployment token ([token permissions](deployment-cloudflare.md#create-the-deployment-token)). |
| `SDR_DEV_RUNTIME` | Local shell (optional) | Overrides the automatic local BFF runtime selector (`workerd` or `node`) in `packages/dev-runtime`. |
| `CLOUDFLARE_ENV` | Local / build (optional) | Wrangler environment selector tracked in Dashboard and Admin `turbo.json` build cache keys. |

---

## Pre-launch vs. launch switch summary

| Switch | Where to set | Pre-launch (waitlist only) | Public launch |
| --- | --- | --- | --- |
| `VITE_WAITLIST_INTAKE` | GitHub `sdr-production` var (redeploy `marketing`) | `true` once waitlist gates pass | `true` or `false` |
| `WAITLIST_INTAKE` / `WAITLIST_DISPATCH` | Cloudflare `sdr-email` Worker vars | `true` once waitlist gates pass | `true` or `false` |
| `VITE_AUTH_ENABLED` | GitHub `sdr-production` var (redeploy `marketing` & `dashboard`) | `false` (default) | `true` |
| `VITE_MARKETING_ANALYTICS` | GitHub `sdr-production` var (redeploy `marketing`) | `false` (default) | Optional (`true` after policy review) |
| `VITE_DASHBOARD_ANALYTICS` / `DASHBOARD_ANALYTICS` | Build var + Cloudflare `sdr-dashboard` var | `false` (default) | Optional (`true` after policy review) |
