# Cookie Policy

How SDR uses cookies, local storage and in-memory identifiers, and how you control optional
analytics.

## How browser storage works

Cookies are small values that your browser can send with requests to a site. Local storage stays
in your browser until a site reads or removes it, or you clear it. Data held in memory lasts only
for the active page session. These mechanisms serve different purposes.

## Account access and security

Clerk uses cookies and related browser storage across Stale Co. Auth and the SDR Dashboard to
verify sign-in, maintain sessions and protect your account. Cloudflare can use cookies and
Turnstile checks to verify that traffic is legitimate and remember a completed security challenge.
These technologies operate independently of analytics consent. Their lifetimes depend on the
session or security check. Blocking them can interrupt sign-in, waitlist signup or security checks.

## Theme preference

Local storage under sdr-theme remembers the appearance you select in this browser until you
change the setting or clear site data. It does not identify your account.

## Analytics preference

We do not use analytics cookies. Public marketing analytics runs in cookieless in-memory mode on
public pages unless you opt out. If you opt out under Cookies in the website footer, we remember
your refusal for up to 90 days in local storage in this browser. The local preference contains only
your decision, the policy version and the expiry time, with no account or visitor identifier.

Dashboard analytics is off by default unless you accept it in Dashboard Settings. If your saved
choice expires or the policy changes materially, or if we cannot reliably read browser storage,
dashboard analytics stays off until you opt in again.

## Marketing and dashboard analytics

On public marketing pages, PostHog uses an in-memory identifier that lasts only for the current
page session to measure page views, clicks, heatmaps, masked session replays and optional surveys.
We discard it when you opt out or close the page, and we do not link it to an SDR account. Private
waitlist verification and unsubscribe links, sign-in pages and the SDR Dashboard are excluded from
session replay and autocapture. Dashboard analytics requires a separate opt-in in Dashboard
Settings.

Analytics requests can disclose technical details such as your IP address and browser type in
network transport, though IP addresses are anonymized and geolocation is disabled in PostHog. We
do not use advertising cookies. The Privacy Policy explains what we measure and exclude.

## Changing your choice

Choose Cookies in the website footer to opt out of (or re-enable) public marketing analytics, or
open Dashboard Settings to change dashboard analytics permission. Opting out immediately stops new
capture and session recording and clears the in-memory session. We remember your decision to keep
analytics off. Opting out does not delete events already received. See the Privacy Policy or email
support@sdr.staleco.com for information about requesting deletion.

## Browser controls

You can inspect, block or remove cookies and local storage in your browser settings. Clearing site
data removes saved preferences and can sign you out. It does not cancel an account, revoke API keys
or remove an email address from the waitlist.
