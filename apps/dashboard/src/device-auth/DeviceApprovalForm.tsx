import type {
  ApiKeyExpiration,
  ApiKeyScope,
  ApproveDeviceAuthRequest,
  DeviceAuthSessionResponse,
} from "@staleco/sdr-api-client";
import {
  Button,
  InlineAlert,
  PermissionOption,
  Segments,
  SplitTileAction,
  TextField,
} from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { type FormEvent, useMemo, useState } from "react";
import { SCOPE_OPTIONS, buildExpirations } from "../lib/dashboard-adapters";
import styles from "./DeviceApproval.module.css";

interface DeviceApprovalFormProps {
  readonly session: DeviceAuthSessionResponse;
  readonly pendingAction: "approve" | "deny" | null;
  readonly conflictReason?: "key_limit_reached";
  readonly submitError?: string;
  readonly onApprove: (input: ApproveDeviceAuthRequest) => void;
  readonly onDeny: () => void;
}

export function DeviceApprovalForm({
  session,
  pendingAction,
  conflictReason,
  submitError,
  onApprove,
  onDeny,
}: DeviceApprovalFormProps) {
  const [name, setName] = useState(session.clientName.slice(0, 64));
  const [scopes, setScopes] = useState<ApiKeyScope[]>([...session.requestedScopes]);
  const [expiration, setExpiration] = useState<ApiKeyExpiration>("30d");
  const [attempted, setAttempted] = useState(false);
  const expirations = useMemo(() => buildExpirations(Date.now()), []);
  const selectedExpiry = expirations.find((option) => option.value === expiration);
  const trimmedName = name.trim();
  const invalidName = trimmedName.length < 1 || trimmedName.length > 64;
  const busy = pendingAction !== null;

  function toggleScope(scope: ApiKeyScope, checked: boolean) {
    setScopes((current) =>
      checked
        ? current.includes(scope)
          ? current
          : [...current, scope]
        : current.filter((item) => item !== scope),
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    if (busy || invalidName || scopes.length === 0) return;
    onApprove({ name: trimmedName, scopes, expiration });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      {conflictReason === "key_limit_reached" && (
        <InlineAlert tone="error">
          Active key limit reached.{" "}
          <Link to="/keys" className={styles.inlineLink}>
            Revoke an active key in API Keys
          </Link>{" "}
          and try approving again.
        </InlineAlert>
      )}
      {submitError && !conflictReason && <InlineAlert tone="error">{submitError}</InlineAlert>}

      <fieldset disabled={busy} className={styles.fields} aria-label="Device authorization">
        <TextField
          label="Key Label"
          value={name}
          maxLength={64}
          onChange={(event) => setName(event.target.value)}
          autoComplete="off"
          aria-required="true"
          error={
            attempted && invalidName ? "Enter a key label between 1 and 64 characters." : undefined
          }
          hint="Label for the CLI or MCP client key minted on approval (1–64 characters)."
        />

        <fieldset className={styles.scopes} aria-invalid={attempted && scopes.length === 0}>
          <legend>
            Scopes <span>{scopes.length} selected</span>
          </legend>
          {SCOPE_OPTIONS.map(({ value, description }) => {
            const scope = value as ApiKeyScope;
            return (
              <PermissionOption
                key={scope}
                paper
                label={scope}
                description={description}
                value={scope}
                checked={scopes.includes(scope)}
                onChange={(event) => toggleScope(scope, event.target.checked)}
              />
            );
          })}
          {attempted && scopes.length === 0 && (
            <InlineAlert tone="error">Select at least one scope.</InlineAlert>
          )}
        </fieldset>

        <div className={styles.expiry}>
          <div>
            Expiration <span>Default 30d · {selectedExpiry?.preview}</span>
          </div>
          <Segments
            label="Expiration"
            options={expirations}
            value={expiration}
            onChange={(value) => setExpiration(value as ApiKeyExpiration)}
          />
        </div>
      </fieldset>

      <div className={styles.actions}>
        <SplitTileAction
          label={pendingAction === "approve" ? "Approving…" : "Approve"}
          treatment="split"
          icon="✓"
          type="submit"
          disabled={busy}
        />
        <Button variant="outline" type="button" disabled={busy} onClick={onDeny}>
          {pendingAction === "deny" ? "Denying…" : "Deny"}
        </Button>
      </div>
    </form>
  );
}
