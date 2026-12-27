import type { useUser } from "@clerk/clerk-react";
import {
  Avatar,
  Button,
  DataRow,
  InlineAlert,
  TextField,
  ThemeSelector,
  useMediaQuery,
  useTheme,
} from "@staleco/sdr-components";
import { useLayoutEffect, useRef, useState } from "react";
import { useDashboardAnalytics } from "../components/DashboardAnalytics";
import { PageHeader } from "../components/PageHeader";
import { type AccountView, legalUrls, manageUrl } from "../lib/accounts-url";
import type { AnalyticsConsent } from "../lib/analytics/consent";
import { Security } from "./Security";
import styles from "./Settings.module.css";
import type { Workspace } from "./workspace";

export type User = NonNullable<ReturnType<typeof useUser>["user"]>;
type Limits = Extract<Workspace, { status: "active" }>;

function Identity({ user }: { user: User }) {
  const email = user.primaryEmailAddress;
  const name = user.fullName || user.username || "Personal workspace";
  return (
    <DataRow
      layout="identity"
      label={name}
      leading={
        <Avatar
          className={styles.avatar}
          name={name}
          src={user.hasImage ? user.imageUrl : undefined}
        />
      }
      description={
        <>
          {email?.emailAddress ?? "No primary email"}{" "}
          {email?.verification.status === "verified" && (
            <span className={styles.verified}>Verified</span>
          )}
        </>
      }
    >
      <span className={styles.id}>{user.id}</span>
    </DataRow>
  );
}

function Profile({ user, href }: { user: User; href: (view: AccountView) => string | undefined }) {
  const providers = user.externalAccounts.filter((a) => a.verification?.status === "verified");
  return (
    <section className={styles.profile}>
      <header>
        <h2>Profile</h2>
        <a className={styles.control} href={href("profile")}>
          Edit Profile
        </a>
      </header>
      <Identity user={user} />
      {providers.map((account) => {
        const provider = account.provider;
        const supported = provider === "google" || provider === "github";
        return (
          <DataRow
            key={account.id}
            layout="preference"
            label={account.providerTitle()}
            description={account.username ? `@${account.username}` : account.emailAddress}
          >
            <span className={styles.connected}>Connected</span>
            {supported && (
              <a aria-label={`Disconnect ${account.providerTitle()}`} href={href("providers")}>
                Disconnect
              </a>
            )}
          </DataRow>
        );
      })}
      {!providers.length && (
        <DataRow label="Connected accounts" layout="preference">
          <a href={href("providers")}>Manage</a>
        </DataRow>
      )}
    </section>
  );
}

function analyticsStatusCopy(consent: AnalyticsConsent): string {
  switch (consent.state) {
    case "granted":
      return "Optional dashboard analytics is on for Quick Connect setup events.";
    case "refused":
      return "Analytics declined. Optional analytics is off.";
    case "withdrawn":
      return "Consent withdrawn. Optional analytics is off.";
    case "expired":
      return "Your analytics preference expired. Optional analytics is off.";
    case "unavailable":
      return "Could not verify browser storage. Optional analytics is off for this visit.";
    default:
      return "Optional analytics is off by default. Key creation and secrets are never tracked.";
  }
}

function AnalyticsPreference() {
  const { enabled, consent, grant, refuse, withdraw } = useDashboardAnalytics();
  if (!enabled) return null;
  return (
    <section>
      <header>
        <h2>Analytics</h2>
        <span>{consent.state === "granted" ? "Opted in" : "Off"}</span>
      </header>
      <output>{analyticsStatusCopy(consent)}</output>
      <div className={styles.analyticsActions}>
        {consent.state === "granted" ? (
          <Button variant="outline" onClick={withdraw}>
            Withdraw consent
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={grant}>
              Allow analytics
            </Button>
            {consent.state !== "refused" && (
              <Button variant="outline" onClick={refuse}>
                Decline
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function ConfirmDelete({
  deleteAccount,
  close,
}: {
  deleteAccount: () => Promise<void>;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<"idle" | "pending" | "failed">("idle");
  const pending = status === "pending";
  const confirmed = confirmation.trim() === "DELETE";

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function confirm() {
    if (!confirmed || pending) return;
    setStatus("pending");
    try {
      await deleteAccount();
      close();
    } catch {
      setStatus("failed");
    }
  }

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="delete-workspace-title"
      onCancel={(event) => (pending ? event.preventDefault() : close())}
    >
      <h2 id="delete-workspace-title">Delete SDR Workspace</h2>
      <p>
        This permanently revokes all active API keys and removes your usage history and SDR
        workspace records. Your Clerk identity remains managed via Stale Co. Auth.
      </p>
      <div className={styles.dialogField}>
        <TextField
          label="Type DELETE to confirm"
          placeholder="DELETE"
          autoComplete="off"
          spellCheck={false}
          disabled={pending}
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      </div>
      {status === "failed" && (
        <div className={styles.dialogAlert}>
          <InlineAlert tone="error">
            Workspace deletion could not be completed. Refresh and try again.
          </InlineAlert>
        </div>
      )}
      <div>
        <Button variant="destructive" disabled={!confirmed || pending} onClick={confirm}>
          {pending ? "Deleting…" : "Delete Workspace"}
        </Button>
        <Button variant="outline" disabled={pending} onClick={close}>
          Cancel
        </Button>
      </div>
    </dialog>
  );
}

function LegalSection() {
  const links = legalUrls();
  if (!links) return null;
  return (
    <section>
      <header>
        <h2>Legal</h2>
        <span>Policies</span>
      </header>
      <nav aria-label="Legal policies" className={styles.legalLinks}>
        <a href={links.privacy} rel="noopener noreferrer">
          Privacy Policy
        </a>
        <a href={links.terms} rel="noopener noreferrer">
          Terms of Service
        </a>
        <a href={links.cookies} rel="noopener noreferrer">
          Cookie Policy
        </a>
        <a href={links.acceptableUse} rel="noopener noreferrer">
          Acceptable Use Policy
        </a>
      </nav>
    </section>
  );
}

function Preferences({
  workspace,
  onDeleteAccount,
}: {
  workspace?: Limits;
  onDeleteAccount?: () => Promise<void>;
}) {
  const { preference, setPreference } = useTheme();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const canDelete = Boolean(workspace && onDeleteAccount);
  return (
    <div className={styles.preferences}>
      <section>
        <header>
          <h2>Appearance</h2>Portal theme
        </header>
        <ThemeSelector value={preference} onChange={setPreference} />
        <p>Synced with Archival Paper Light and Obsidian Dark tokens.</p>
      </section>
      <AnalyticsPreference />
      <section>
        <header>
          <h2>Workspace Limits</h2>
          {workspace && <span>{workspace.tier} tier</span>}
        </header>
        {workspace ? (
          <>
            <DataRow label="Account Status">
              <span className={styles.connected}>Active</span>
            </DataRow>
            <DataRow label="Monthly Quota" strong>
              {workspace.dailyQuota.toLocaleString("en-US")} req / month
            </DataRow>
            <DataRow label="Active Key Cap" strong>
              {workspace.maxKeys} active keys
            </DataRow>
            {workspace.expiryDays !== undefined && (
              <DataRow label="Default Expiry">{workspace.expiryDays} days</DataRow>
            )}
          </>
        ) : (
          <p>Workspace status and limits are unavailable.</p>
        )}
      </section>
      <LegalSection />
      <section className={styles.danger}>
        <h2>Danger Zone</h2>
        <p>
          Permanently revoke all active API keys and delete your SDR workspace. This action cannot
          be undone.
        </p>
        <Button
          variant="destructive"
          disabled={!canDelete}
          onClick={() => setConfirmingDelete(true)}
        >
          Delete Account
        </Button>
        {!canDelete && <small>Workspace deletion is unavailable.</small>}
        {confirmingDelete && onDeleteAccount && (
          <ConfirmDelete deleteAccount={onDeleteAccount} close={() => setConfirmingDelete(false)} />
        )}
      </section>
    </div>
  );
}

export function Settings({
  user,
  sessionId,
  workspace,
  onDeleteAccount,
}: {
  user: User;
  sessionId: string;
  workspace?: Limits;
  onDeleteAccount?: () => Promise<void>;
}) {
  const { preference } = useTheme();
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  const href = (view: AccountView) => manageUrl(view, preference);
  return (
    <div className={styles.page}>
      <PageHeader
        title="Settings"
        description={
          mobile
            ? "Identity, security, appearance, and workspace."
            : "Identity, security, appearance, and workspace lifecycle."
        }
        actions="Identity managed via Clerk"
      />
      {!href("profile") && <InlineAlert>Account management is unavailable.</InlineAlert>}
      <div className={styles.columns}>
        <div className={styles.identity}>
          <Profile user={user} href={href} />
          <Security user={user} currentId={sessionId} href={href} />
        </div>
        <Preferences workspace={workspace} onDeleteAccount={onDeleteAccount} />
      </div>
    </div>
  );
}
