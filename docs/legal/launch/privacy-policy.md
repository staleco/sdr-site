# Privacy Policy

How Stale Co. collects, uses and protects information when you visit SDR, join the waitlist, manage
your account or connect a developer tool.

## Website visits

You can read public pages without signing in. Your browser sends technical information including
your IP address, browser type, the resource requested and the time of the request. We use this
information to deliver the website, troubleshoot problems and protect the service.

Cloudflare provides hosting and security services. Your browser also requests typefaces from
Google Fonts. These providers receive network and browser information when they handle a request.

## Waitlist and access invitations

We use Cloudflare Turnstile to protect waitlist signup from automated submissions. When you try to
join, Cloudflare processes your IP address and browser or device details to assess the request. We
check the result with Cloudflare without including your email address. This security check operates
independently of optional analytics.

When you submit your email address, we store it to send a verification email along with request and
resend times, delivery status, link expiry and a protected hash of the private link token. You join
only after following the link and choosing Confirm my email. Verification links expire 24 hours
after issuance, and you can request a new link after 60 seconds, up to five resends in 24 hours.

An authorized Stale Co. administrator can also send a verification email or an invitation to join
the waitlist. After confirmation, we keep your email address, registration time, invitation status,
welcome receipt delivery records and unsubscribe link hashes to manage access updates. Joining the
waitlist does not create an SDR account or authorize optional analytics.

Waitlist emails are outbound only. You can leave the waitlist at any time by following the
unsubscribe link in your welcome email and confirming your choice, or by contacting
support@sdr.staleco.com.

## Account registration and sign-in

We use Clerk via Stale Co. Auth to register users, verify identities, manage sessions and help
recover access. The information requested depends on the sign-up method you choose. It can include
your email address, name, username, phone number and profile image. Clerk handles authentication
information such as passwords, verification codes and additional verification factors where your
sign-in method uses them.

If you sign in with another service, that provider shares the information you authorize, such as
your provider account identifier, verified email address, display name and avatar. The provider’s
own privacy policy applies to your use of that service.

We use your account identifier, profile information, verification status and session information
to identify your account, display your profile, authorize access and provide support. Clerk also
processes information about sign-in attempts, devices, browsers and IP addresses to secure accounts
and detect abuse.

## API keys, workspace records and service usage

We store information about your API keys, including their names, identifying prefixes, cryptographic
hashes, permissions, status and lifecycle dates. We use these records to show you which keys have
access and to let you manage or revoke them. The dashboard displays a new key’s secret once in
memory and does not save it in browser storage or logs.

If you use hosted System Design Record workspace features, we store the SDR records and revisions
you save to your account so you can list, search, retrieve and update them across sessions.

We use request counts, outcomes and activity times to show usage, enforce monthly and per-minute
quotas, apply rate limits and investigate misuse. Service usage is measured independently of
optional analytics. We do not use the contents of your queries, prompts, stored records or private
payloads for growth reporting.

## Optional analytics

On public marketing pages, we use PostHog in cookieless in-memory mode to understand page visits,
interactions, click heatmaps, masked session replays, documentation handoffs, waitlist CTA clicks
and optional in-page surveys. We do not set analytics cookies or store a persistent visitor
identifier across browser sessions, and we do not connect marketing visits to your SDR account.
All form inputs are masked in session replays, IP addresses are anonymized at ingestion and
geolocation enrichment is disabled. You can opt out of marketing analytics at any time by choosing
Cookies in the website footer.

We ask separately in Dashboard Settings for permission to measure dashboard setup interactions,
such as viewing Quick Connect options or choosing a connection method. We use an analytics-specific
identifier instead of your account ID. For interface experiments we can record which version you
saw. Declining dashboard analytics does not affect your access, permissions or quotas.

We exclude sign-up, sign-in, waitlist verification and unsubscribe pages, API key creation and
secret handling from PostHog session replay and autocapture. We do not send email addresses,
profile details, API keys or their labels, authentication tokens, form contents, prompts, source
code or query text as analytics events. We do not use advertising cookies.

## Why we use and share information

We process account, key, workspace and service information to provide the service you request. We
rely on consent for optional analytics and waitlist updates. We also process information to meet
legal obligations and for our legitimate interests in securing the service and preventing fraud,
where those interests are not outweighed by your rights.

We share information with the providers described here and with providers that deliver service
emails and support. We limit access to what each task requires. We may disclose information when
required by law or necessary to protect our users, rights or systems. We do not sell personal
information. We apply legally required safeguards to international transfers.

## Retention and deletion

We delete unconfirmed waitlist requests, verification hashes, resend records and queued messages
seven days after your last accepted request or resend. We keep confirmed waitlist entries until
you unsubscribe, register or the list closes, and retain administrator action logs without email
addresses for 30 days.

We keep account status, API key metadata and hosted workspace records while needed to operate your
SDR workspace. Deleting your SDR workspace from Dashboard Settings immediately revokes all active
API keys, invalidates cached key metadata, removes your stored workspace records, keys, quotas and
daily usage history, and retains a non-recyclable inactive status record to prevent account ID
reuse and protect service integrity. Deleting your SDR workspace does not delete your shared
Stale Co. Auth Clerk identity, which you manage separately.

We limit technical and diagnostic records to the periods needed for reporting, troubleshooting and
security. We delete or de-identify analytics events when they are no longer needed to measure the
interaction or experiment. The lifetime of your browser preference is separate from the retention
of events already received.

## Your rights and choices

You can update your profile and sessions in Stale Co. Account via Dashboard Settings, revoke keys
or delete your SDR workspace in the dashboard, and manage website analytics consent by choosing
Cookies in the website footer. Manage dashboard analytics consent in Dashboard Settings. Withdrawal
stops new collection and does not erase earlier events or affect the lawfulness of earlier
processing.

Depending on your location, you may request access, correction, deletion or a portable copy of your
information, object to processing, restrict its use or complain to a data protection authority.
Email support@sdr.staleco.com from the account or waitlist address involved and describe your
request. We may need to verify your identity. Do not send passwords, verification codes, API keys
or private queries. For general enquiries, contact hello@sdr.staleco.com.

We may be unable to identify an individual public website visit once its random identifier is gone.
We do not link browsing history to an account to reconstruct that information.
