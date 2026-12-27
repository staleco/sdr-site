# 0017: Adopt Pre-Bundled `posthog-js` with Cookieless Replay, Heatmaps, Autocapture, and Surveys on Marketing

- **Status:** Accepted
- **Date:** 2026-12-27
- **Supersedes:** [0009](0009-waitlist-analytics.md) for Marketing SDK transport, consent timing, and automatic capture features

## Context

[ADR-0008](0008-posthog-analytics-and-data-policy.md) and [ADR-0009](0009-waitlist-analytics.md)
originally limited `apps/marketing` to direct `fetch` event capture behind an opt-in banner with
autocapture, session replay, heatmaps, and surveys disabled. While minimal, direct capture cannot
show interaction friction (scroll depth, click heatmaps, session replays) or collect in-product
visitor surveys on public marketing pages.

At the same time, we must preserve strict security boundaries:

- Keep `apps/dashboard` and `apps/admin` completely free of `posthog-js` so Clerk sessions,
  one-time SDR API key secrets, and internal admin workflows can never enter browser replay or
  autocapture.
- Keep Marketing CSP `script-src` free of third-party analytics script hosts.
- Never capture private waitlist verification or unsubscribe link tokens (`/verify`, `/unsubscribe`)
  or form input values (waitlist email addresses).

## Decision

1. **Pre-bundled `posthog-js` in `apps/marketing` only:** Lazy-load
   `posthog-js/dist/module.full.no-external` with `disable_external_dependency_loading: true` when
   `VITE_MARKETING_ANALYTICS="true"` and valid `VITE_POSTHOG_PROJECT_TOKEN` and
   `VITE_POSTHOG_REGION` (`us` | `eu`) are configured. Keep `script-src` strict (no remote PostHog
   script hosts). Allow `worker-src 'self' blob:` (Session Replay compression worker) and
   `style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com` (Survey styles) only when
   Marketing analytics is enabled.
2. **Always-on cookieless visit capture with opt-out on `/cookies`:** Initialize `posthog-js` on
   eligible public marketing pages with `persistence: "memory"`, `person_profiles: "identified_only"`
   (never calling `identify()`), `disable_capture_url_hashes: true`, `autocapture: true`,
   `capture_pageview: "history_change"`, `capture_pageleave: "if_capture_pageview"`,
   `capture_heatmaps: true`, `disable_surveys: false`, and
   `session_recording: { maskAllInputs: true }`. Do not set analytics cookies or write visitor IDs
   to `localStorage`. Provide an opt-out toggle on `/cookies` that calls
   `posthog.opt_out_capturing()` + `posthog.stopSessionRecording()` and persists only the opt-out
   preference locally for 90 days.
3. **Exclude private waitlist routes completely:** Never initialize or run `posthog-js` on
   `/verify` or `/unsubscribe`, immediately stop session recording and opt out if navigating to
   those routes, and filter them in `before_send` alongside stripping `$ip`.
4. **Preserve Dashboard isolation and PostHog project hardening:** Keep `apps/dashboard` on its
   separate opt-in server-side BFF relay (`POST /api/analytics` with HMAC-SHA256 opaque IDs). On
   the production PostHog project (`SDR`, US Cloud), enable autocapture, session replay (`30d`
   retention), heatmaps, and surveys while keeping `anonymize_ips: true` and `GeoIP` disabled.

## Alternatives Considered

- **Keep direct `fetch` capture only:** Minimal bundle and strict opt-in, but cannot provide
  session replay, heatmaps, autocapture, or surveys.
- **Standard lazy-loaded `posthog-js` CDN bundles:** Smaller initial bundle, but requires
  widening `script-src` to `https://*.posthog.com` and trusting runtime remote script loads.
- **PostHog `cookieless_mode: "always"`:** Drops client session IDs required by Session Replay and
  Surveys; `persistence: "memory"` preserves zero cookies and zero analytics storage while
  supporting all four features within a visit.

## Consequences

### Positive

- Public marketing gains autocapture, heatmaps, masked session replay, and surveys without adding
  analytics cookies, external script origins, or Dashboard/auth exposure.
- Custom waitlist and documentation handoff events continue flowing to the same PostHog project.

### Trade-offs & Risks

- The async `posthog-js/dist/module.full.no-external` chunk adds client bundle weight when
  analytics is enabled (lazy-loaded only when enabled and not opted out).
- Always-on session replay and surveys without prior opt-in carry jurisdiction-specific consent
  considerations (e.g. EU/UK ePrivacy); the `/cookies` opt-out control and build-time switch remain
  available, and opt-in gating can be re-enabled without replacing the SDK.

## References

- [Data platform and policy](../architecture/data-platform.md)
- [Privacy Policy](../legal/launch/privacy-policy.md) and [Cookie Policy](../legal/launch/cookie-policy.md)
- [ADR-0008](0008-posthog-analytics-and-data-policy.md) and [ADR-0009](0009-waitlist-analytics.md)
