import { Card, LinkButton, Pill } from "@staleco/sdr-components";
import { createFileRoute } from "@tanstack/react-router";
import { SignalBand } from "../components/SignalBand";
import { buildAccountsHref } from "../lib/accounts-url";
import styles from "./access.module.css";

export const Route = createFileRoute("/access")({
  component: AccessPage,
});

export function AccessPage() {
  const signInHref = buildAccountsHref("/sign-in");

  return (
    <>
      <section className={styles.headerBand}>
        <div className={styles.headerInner}>
          <div>
            <Pill tone="gold">PRIVATE ACCESS · DASHBOARD &amp; KEYS</Pill>
          </div>
          <h1 className={styles.title}>Account-gated access built for clean key hygiene.</h1>
          <p className={styles.lead}>
            The hosted SDR API requires an active account and a scoped API key, while the offline
            CLI runs locally without an account. Sign-in uses Stale Co. Auth via Clerk and key
            management runs over private Cloudflare Service Bindings.
          </p>
        </div>
      </section>

      <SignalBand
        index="01"
        title="How Onboarding Works"
        summary="Three steps from sign-in to authenticated API, CLI, and MCP calls."
      >
        <div className={styles.stepGrid}>
          <Card bevel="mint">
            <p className={styles.stepNumber}>STEP 01</p>
            <h3 className={styles.cardTitle}>Sign in with Stale Co.</h3>
            <p className={styles.body}>
              Create or sign in to your Stale Co. account to open the SDR Dashboard with modern
              Clerk session security.
            </p>
          </Card>

          <Card bevel="pink">
            <p className={styles.stepNumber}>STEP 02</p>
            <h3 className={styles.cardTitle}>Mint a Scoped API Key</h3>
            <p className={styles.body}>
              Name the key for its target environment (CLI, MCP agent, CI) and copy the full secret
              once on creation.
            </p>
          </Card>

          <Card bevel="gold">
            <p className={styles.stepNumber}>STEP 03</p>
            <h3 className={styles.cardTitle}>Query &amp; Monitor Usage</h3>
            <p className={styles.body}>
              Pass the key via <code>Authorization: Bearer</code> or <code>X-API-Key</code>, inspect
              usage telemetry, and rotate anytime.
            </p>
          </Card>
        </div>
      </SignalBand>

      <SignalBand
        index="02"
        title="Security Guarantees"
        summary="Strict fail-closed boundaries between public marketing pages, the authenticated dashboard, and SDR core."
      >
        <Card>
          <ul className={styles.list}>
            <li>
              <strong>One-time secret reveal:</strong> newly minted SDR API keys are shown once in
              memory and never persisted in <code>localStorage</code>, cookies, or logs.
            </li>
            <li>
              <strong>Fail-closed server verification:</strong> every protected BFF route verifies
              your Clerk session server-side and returns <code>401</code> on missing or expired
              sessions.
            </li>
            <li>
              <strong>Private backend channel:</strong> account membership and key operations run
              from the Dashboard BFF Worker to the SDR backend over Cloudflare Service Bindings.
            </li>
            <li>
              <strong>Instant revocation:</strong> revoke individual keys without disrupting other
              environments or devices.
            </li>
          </ul>

          {signInHref && (
            <div className={styles.ctaRow}>
              <LinkButton variant="primary" href={signInHref}>
                Sign In to Dashboard →
              </LinkButton>
            </div>
          )}
        </Card>
      </SignalBand>
    </>
  );
}
