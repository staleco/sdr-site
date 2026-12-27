# 0016: Domain-Scoped Verified Email Allowlist (`ADMIN_EMAILS`) for `apps/admin`

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

[ADR-0007](0007-split-accounts-dashboard-and-admin-apps.md) authorized `apps/admin` operators via
an `ADMIN_USER_IDS` Worker secret containing opaque Clerk `user_...` identifiers. Looking up and
maintaining raw Clerk user IDs per operator is error-prone and provides no domain guardrail at the
authorization layer.

Stale Co. administrators sign in through the shared `staleco.com` Clerk instance using verified
`@staleco.com` email addresses, while `admin.sdr.staleco.com` remains protected at the edge by
Cloudflare Access.

## Decision

Supersede the `ADMIN_USER_IDS` portion of [ADR-0007](0007-split-accounts-dashboard-and-admin-apps.md)
and authorize `apps/admin` via an explicit, domain-scoped Worker secret named `ADMIN_EMAILS`:

1. **Clerk Custom Session Token claims:** Configure Clerk's session token template on both
   Development and Production instances with:
   ```json
   {
     "email": "{{user.primary_email_address}}",
     "email_verified": "{{user.email_verified}}"
   }
   ```
2. **Strict JWT verification in `packages/bff-auth`:** `verifyClerkSession` attaches a normalized
   `verifiedEmail` only when `sessionClaims.email_verified === true` (strict boolean) and
   `sessionClaims.email` is a valid non-whitespace email address. Dashboard routes continue to rely
   on `userId` only.
3. **Strict `@staleco.com` allowlist in `apps/admin`:** `parseAdminEmails(env.ADMIN_EMAILS)` trims
   and lowercases comma-separated entries and admits only valid `@staleco.com` addresses (rejecting
   external domains, subdomains such as `@sub.staleco.com`, and malformed strings). Any session
   lacking a verified email or not present in `ADMIN_EMAILS` fails closed with `403`.
4. **Unchanged downstream actor identity:** After authorization passes, `apps/admin` continues to
   forward only the verified Clerk `session.userId` as `actor` (`X-SDR-Admin-Id` and
   `WaitlistAdmin`), requiring no changes in `staleco/SDR` or `apps/email`.
5. **Secret hygiene:** `ADMIN_EMAILS` remains a Cloudflare Worker Secret (declared in
   `apps/admin/wrangler.jsonc` `secrets.required`, excluded from Git and client bundles).

## Alternatives Considered

- **Look up the user via Clerk Backend API (`clerk.users.getUser`) on every Admin request:**
  Avoids customizing the Clerk session token, but adds an extra outbound Clerk API round-trip and
  rate-limit dependency to every `/api/admin/*` request.
- **Allow any verified `@staleco.com` email without an explicit allowlist:**
  Simpler to configure, but grants Admin access to every future `@staleco.com` account rather than
  only explicitly authorized operators.
- **Keep `ADMIN_USER_IDS`:**
  Opaque IDs are harder to audit and rotate and do not enforce `@staleco.com` domain ownership.

## Consequences

- Adding or removing an SDR administrator requires updating `ADMIN_EMAILS` in Cloudflare Workers
  (`sdr-admin` → Settings → Variables and Secrets) with their verified `@staleco.com` email.
- Both Clerk Production and Development instances must include `email` and `email_verified` in
  their customized session token template, or `sdr-admin` fails closed with `403`.
- Non-`@staleco.com` addresses are rejected even if accidentally entered into `ADMIN_EMAILS`.
