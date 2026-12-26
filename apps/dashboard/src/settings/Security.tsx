import { Badge, DataRow, InlineAlert, SessionRows } from "@staleco/sdr-components";
import { useQuery } from "@tanstack/react-query";
import type { AccountView } from "../lib/accounts-url";
import { accountKeys } from "../lib/query-keys";
import type { User } from "./Settings";
import styles from "./Settings.module.css";

interface Props {
  user: User;
  currentId: string;
  href: (view: AccountView) => string | undefined;
}

export function Security({ user, currentId, href }: Props) {
  const devices = useQuery({
    queryKey: accountKeys.sessions(currentId),
    queryFn: async () => (await user.getSessions()).filter((s) => s.status === "active"),
    retry: false,
    gcTime: 0,
  });
  const active = devices.isError ? undefined : devices.data;
  return (
    <section className={styles.security}>
      <header>
        <h2>Security &amp; Sessions</h2>
        <a href={href("sessions")} aria-label="Manage sessions">
          {active ? `Manage (${active.length} active)` : "Manage sessions"}
        </a>
      </header>
      <DataRow
        layout="preference"
        label="Multi-Factor Authentication"
        description={
          user.totpEnabled
            ? "TOTP Authenticator app enabled for portal sign-in."
            : "Protect your sign-in with an authenticator app."
        }
      >
        {user.totpEnabled && <Badge size="small">Enabled</Badge>}
        <a className={styles.control} href={href("mfa")}>
          Manage
        </a>
      </DataRow>
      {devices.isPending && <output>Loading sessions…</output>}
      {devices.isError && (
        <InlineAlert tone="error">
          Sessions are unavailable.{" "}
          <button type="button" onClick={() => devices.refetch()}>
            Try again
          </button>
        </InlineAlert>
      )}
      {active?.length === 0 && <p>No active sessions reported.</p>}
      {active && <SessionRows sessions={active} currentId={currentId} />}
    </section>
  );
}
