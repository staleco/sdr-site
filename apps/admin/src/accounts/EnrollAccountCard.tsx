import {
  type AdminAccountEnroll,
  type EnrollAccountStatus,
  isEnrollClerkUserId,
} from "@staleco/sdr-api-client/accounts";
import { Card, Segments, SplitTileAction, TextField } from "@staleco/sdr-components";
import { useEffect, useRef, useState } from "react";
import layout from "../routes/index.module.css";
import styles from "./Accounts.module.css";

interface EnrollAccountCardProps {
  busy: boolean;
  enrolling: boolean;
  errorId?: string;
  onValidityChange: (invalid: boolean) => void;
  onEnroll: (input: AdminAccountEnroll, onSuccess: () => void) => void;
}

const POLICY_COPY: Record<EnrollAccountStatus, { long: string; short: string }> = {
  active: {
    long: "Active accounts can mint API keys immediately on the Free tier.",
    short: "API keys enabled immediately on Free tier.",
  },
  waitlisted: {
    long: "Waitlisted accounts see the waitlist gate until activated.",
    short: "Waitlist gate shown until activated.",
  },
};

export function EnrollAccountCard({
  busy,
  enrolling,
  errorId,
  onValidityChange,
  onEnroll,
}: EnrollAccountCardProps) {
  const [userId, setUserId] = useState("");
  const [status, setStatus] = useState<EnrollAccountStatus>("active");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (errorId) inputRef.current?.focus();
  }, [errorId]);

  const policy = POLICY_COPY[status];

  return (
    <Card className={styles.enrollCard}>
      <form
        aria-label="Enroll account"
        className={styles.enrollForm}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = userId.trim();
          if (!isEnrollClerkUserId(trimmed)) {
            onValidityChange(true);
            inputRef.current?.focus();
            return;
          }
          onValidityChange(false);
          onEnroll({ userId: trimmed, status }, () => setUserId(""));
        }}
      >
        <div className={styles.enrollOptions}>
          <Segments<EnrollAccountStatus>
            label="Initial status"
            disabled={busy}
            options={[
              { value: "active", label: "Active" },
              { value: "waitlisted", label: "Waitlisted" },
            ]}
            value={status}
            onChange={setStatus}
          />
          <p className={layout.scope}>
            <span className={styles.longHint}>{policy.long}</span>
            <span className={styles.shortHint}>{policy.short}</span>
          </p>
        </div>

        <div className={styles.enrollCompose}>
          <TextField
            ref={inputRef}
            label="Clerk user ID"
            type="text"
            placeholder="user_..."
            autoComplete="off"
            spellCheck={false}
            maxLength={128}
            disabled={busy}
            value={userId}
            aria-invalid={errorId ? true : undefined}
            aria-describedby={errorId}
            onChange={(event) => {
              if (errorId) onValidityChange(false);
              setUserId(event.target.value);
            }}
          />
          <SplitTileAction
            type="submit"
            treatment="split"
            className={styles.enrollSubmit}
            disabled={busy}
            label={enrolling ? "Enrolling…" : "Enroll account"}
          />
        </div>
      </form>
    </Card>
  );
}
