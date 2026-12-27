import { normalizeDeviceUserCode } from "@staleco/sdr-api-client/dashboard";
import { InlineAlert, SplitTileAction, TextField } from "@staleco/sdr-components";
import { type FormEvent, useState } from "react";
import styles from "./DeviceApproval.module.css";

interface DeviceCodeEntryProps {
  readonly initialCode?: string;
  readonly invalidInitial?: boolean;
  readonly onSubmit: (normalizedCode: string) => void;
}

export function DeviceCodeEntry({
  initialCode = "",
  invalidInitial = false,
  onSubmit,
}: DeviceCodeEntryProps) {
  const [value, setValue] = useState(initialCode);
  const [attempted, setAttempted] = useState(invalidInitial);
  const normalized = normalizeDeviceUserCode(value);
  const showError = attempted && !normalized;

  function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    if (!normalized) return;
    onSubmit(normalized);
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      {invalidInitial && (
        <InlineAlert tone="error">
          The code in this link is not a valid 8-character device code. Enter or paste the code
          shown in your terminal.
        </InlineAlert>
      )}
      <div className={styles.fields}>
        <TextField
          label="Device Code"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="XXXX-XXXX"
          autoComplete="off"
          spellCheck={false}
          aria-required="true"
          error={showError ? "Enter an 8-character code shown in your terminal." : undefined}
          hint="Paste the 8-character code printed by sdr login (hyphens and case are normalized automatically)."
        />
      </div>
      <div className={styles.actions}>
        <SplitTileAction label="Continue" treatment="split" icon="→" type="submit" />
      </div>
    </form>
  );
}
