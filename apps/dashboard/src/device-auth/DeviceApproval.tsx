import type {
  AccountStatus,
  ApproveDeviceAuthRequest,
  DeviceAuthSessionResponse,
} from "@staleco/sdr-api-client";
import { Badge, Button, DataRow, InlineAlert } from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { PageHeader } from "../components/PageHeader";
import styles from "./DeviceApproval.module.css";
import { DeviceApprovalForm } from "./DeviceApprovalForm";
import { DeviceCodeEntry } from "./DeviceCodeEntry";

export type DeviceApprovalOutcome =
  | { readonly kind: "idle" }
  | { readonly kind: "approved"; readonly userCode: string }
  | { readonly kind: "denied" }
  | { readonly kind: "expired" }
  | { readonly kind: "finalized" }
  | { readonly kind: "forbidden"; readonly accountStatus?: AccountStatus };

export interface DeviceApprovalProps {
  readonly code?: string;
  readonly rawCode?: string;
  readonly session: DeviceAuthSessionResponse | null;
  readonly loading: boolean;
  readonly lookupError?: { readonly status: number; readonly code: string };
  readonly outcome: DeviceApprovalOutcome;
  readonly pendingAction: "approve" | "deny" | null;
  readonly conflictReason?: "key_limit_reached";
  readonly submitError?: string;
  readonly accountStatus?: AccountStatus;
  readonly onEnterCode: (code: string) => void;
  readonly onResetCode: () => void;
  readonly onRetryLookup: () => void;
  readonly onApprove: (input: ApproveDeviceAuthRequest) => void;
  readonly onDeny: () => void;
}

const EXPIRY_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

function formatExpiry(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? EXPIRY_FORMATTER.format(ms) : iso;
}

function accessStatusMessage(status?: AccountStatus): { heading: string; body: string } {
  if (status === "waitlisted") {
    return {
      heading: "Account on waitlist",
      body: "Your account is currently waitlisted. CLI and MCP device login unlocks once your early access invite is activated.",
    };
  }
  if (status === "inactive") {
    return {
      heading: "Workspace inactive",
      body: "Your SDR workspace is currently inactive. Contact support to reactivate your account before approving CLI access.",
    };
  }
  if (status === "suspended") {
    return {
      heading: "Account suspended",
      body: "API key provisioning and device login are suspended for this workspace. Contact support for a review.",
    };
  }
  return {
    heading: "Account access required",
    body: "Your account does not currently have active API key access. Check your workspace status before approving CLI login.",
  };
}

function renderStatusPanel(props: DeviceApprovalProps) {
  const { outcome, lookupError, session, accountStatus, onResetCode, onRetryLookup } = props;

  if (outcome.kind === "approved") {
    return (
      <div className={styles.outcome}>
        <InlineAlert tone="info">
          Approved — you can close this tab and return to your terminal.
        </InlineAlert>
        <p className={styles.outcomeNote}>
          A new API key for <code>{outcome.userCode}</code> was delivered directly to your CLI over
          TLS. No plaintext secret is ever exposed in your browser.
        </p>
        <div className={styles.outcomeActions}>
          <Link to="/keys" className={styles.back}>
            View API Keys
          </Link>
        </div>
      </div>
    );
  }

  if (outcome.kind === "denied") {
    return (
      <div className={styles.outcome}>
        <InlineAlert tone="info">Login request denied.</InlineAlert>
        <p className={styles.outcomeNote}>
          No API key was created. You can close this tab or run <code>sdr login</code> again later.
        </p>
      </div>
    );
  }

  if (outcome.kind === "forbidden" || lookupError?.status === 403) {
    const status = outcome.kind === "forbidden" ? outcome.accountStatus : accountStatus;
    const copy = accessStatusMessage(status);
    return (
      <div className={styles.outcome}>
        <InlineAlert tone="error">{copy.heading}</InlineAlert>
        <p className={styles.outcomeNote}>{copy.body}</p>
        <div className={styles.outcomeActions}>
          <Link to="/settings" className={styles.back}>
            Check Account Status
          </Link>
        </div>
      </div>
    );
  }

  if (outcome.kind === "expired" || lookupError?.status === 404 || lookupError?.status === 410) {
    return (
      <div className={styles.outcome}>
        <InlineAlert tone="error">
          This device code is unknown or expired. Re-run <code>sdr login</code> in your terminal to
          generate a fresh code.
        </InlineAlert>
        <div className={styles.outcomeActions}>
          <Button variant="outline" type="button" onClick={onResetCode}>
            Enter another code
          </Button>
        </div>
      </div>
    );
  }

  if (outcome.kind === "finalized" || (session && session.status !== "pending")) {
    return (
      <div className={styles.outcome}>
        <InlineAlert tone="info">
          Device code already finalized. Re-run <code>sdr login</code> in your terminal if you need
          a new session.
        </InlineAlert>
        <div className={styles.outcomeActions}>
          <Button variant="outline" type="button" onClick={onResetCode}>
            Enter another code
          </Button>
          <Link to="/keys" className={styles.back}>
            View API Keys
          </Link>
        </div>
      </div>
    );
  }

  if (lookupError) {
    return (
      <div className={styles.outcome}>
        <InlineAlert tone="error">
          Could not load the device login request. Check your connection and try again.
        </InlineAlert>
        <div className={styles.outcomeActions}>
          <Button variant="outline" type="button" onClick={onRetryLookup}>
            Try again
          </Button>
          <Button variant="outline" type="button" onClick={onResetCode}>
            Enter another code
          </Button>
        </div>
      </div>
    );
  }

  return null;
}

export function DeviceApproval(props: DeviceApprovalProps) {
  const { code, rawCode, session, loading, outcome, onEnterCode, onApprove, onDeny } = props;
  const statusPanel = renderStatusPanel(props);
  const badgeTreatment =
    outcome.kind === "approved"
      ? "filled"
      : outcome.kind === "denied" || outcome.kind === "expired" || outcome.kind === "forbidden"
        ? "muted"
        : "outline";
  const badgeLabel =
    outcome.kind === "approved"
      ? "Approved"
      : outcome.kind === "denied"
        ? "Denied"
        : outcome.kind === "expired"
          ? "Expired"
          : outcome.kind === "finalized"
            ? "Finalized"
            : session
              ? session.status
              : code
                ? "Checking"
                : "Awaiting code";

  return (
    <div className={styles.page}>
      <PageHeader
        compact
        title="Device Login"
        description="Confirm the code from your terminal to authorize CLI and hosted MCP access."
        actions={
          <Link className={styles.back} to="/keys">
            ← API Keys
          </Link>
        }
      />

      <div className={styles.columns}>
        <section className={styles.primary}>
          <div className={styles.title}>
            <h2>{session ? "Authorize Client" : "Verify Device Code"}</h2>
            <Badge treatment={badgeTreatment}>{badgeLabel}</Badge>
          </div>

          {!code ? (
            <DeviceCodeEntry
              initialCode={rawCode}
              invalidInitial={Boolean(rawCode)}
              onSubmit={onEnterCode}
            />
          ) : loading && !statusPanel ? (
            <output className={styles.loading}>
              Looking up device code <code>{code}</code>…
            </output>
          ) : statusPanel ? (
            statusPanel
          ) : session ? (
            <DeviceApprovalForm
              key={session.userCode}
              session={session}
              pendingAction={props.pendingAction}
              conflictReason={props.conflictReason}
              submitError={props.submitError}
              onApprove={onApprove}
              onDeny={onDeny}
            />
          ) : null}
        </section>

        <aside className={styles.summary} aria-label="Device request details">
          <div className={styles.title}>
            <h2>Request Details</h2>
            <span>TLS direct delivery</span>
          </div>

          <div className={styles.codeCard}>
            <span className={styles.codeLabel}>USER CODE</span>
            <strong className={styles.codeValue}>{session?.userCode ?? code ?? "—"}</strong>
          </div>

          <div className={styles.rows}>
            <DataRow label="Client" strong>
              {session?.clientName ?? "—"}
            </DataRow>
            <DataRow label="Expires">{session ? formatExpiry(session.expiresAt) : "—"}</DataRow>
            <DataRow label="Requested scopes">
              {session ? session.requestedScopes.join(", ") : "—"}
            </DataRow>
            <DataRow label="Secret delivery">Direct to CLI over TLS (hidden in browser)</DataRow>
          </div>

          <p className={styles.securityNote}>
            Verify that the code above matches your terminal before clicking Approve. You can revoke
            any minted key immediately from API Keys.
          </p>
        </aside>
      </div>
    </div>
  );
}
