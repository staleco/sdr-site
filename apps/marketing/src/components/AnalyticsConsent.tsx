import { Button } from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AnalyticsConsent as AnalyticsConsentState } from "../lib/analytics/consent";
import { ANALYTICS_PREFERENCE_KEY, type AnalyticsPreferences } from "../lib/analytics/preferences";
import { isAnalyticsOptedOut } from "../lib/analytics/visit";
import styles from "./AnalyticsConsent.module.css";

export interface AnalyticsConsentProps {
  readonly preference: ReturnType<typeof usePreference>;
}

function statusCopy(consent: AnalyticsConsentState): string {
  switch (consent.state) {
    case "refused":
    case "withdrawn":
      return "You have opted out of marketing analytics. Capture and session replay are off.";
    case "unavailable":
      return "We couldn’t save your choice to browser storage. You can still opt out for this visit.";
    default:
      return "Marketing analytics is active in cookieless in-memory mode (autocapture, heatmaps, masked session replay, and surveys).";
  }
}

export function usePreference(
  store: AnalyticsPreferences,
  apply: (choice: AnalyticsConsentState) => void,
) {
  const [consent, update] = useState<AnalyticsConsentState>();
  const inMemoryOptOut = useRef(false);
  const setConsent = useCallback(
    (choice: AnalyticsConsentState) => {
      inMemoryOptOut.current = choice.state === "withdrawn" && store.read().state === "unavailable";
      apply(choice);
      update(choice);
    },
    [apply, store],
  );
  useEffect(() => {
    const refresh = () => {
      const next = store.read();
      if (next.state === "unavailable" && inMemoryOptOut.current) return;
      apply(next);
      update(next);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === ANALYTICS_PREFERENCE_KEY || event.key === null) refresh();
    };
    refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [store, apply]);

  return { consent, setConsent, store };
}

function PreferenceActions({ consent, setConsent, store }: ReturnType<typeof usePreference>) {
  if (isAnalyticsOptedOut(consent)) {
    return (
      <Button variant="outline" onClick={() => setConsent(store.grant())}>
        Re-enable analytics
      </Button>
    );
  }
  return (
    <Button
      variant="outline"
      onClick={() => {
        const saved = store.withdraw();
        setConsent(saved.state === "unavailable" ? { state: "withdrawn" } : saved);
      }}
    >
      Opt out of analytics
    </Button>
  );
}

export function AnalyticsConsent({ preference }: AnalyticsConsentProps) {
  if (!preference.consent) return null;
  return (
    <section className={styles.panel} aria-labelledby="analytics-preferences-heading">
      <div className={styles.copy}>
        <h2 id="analytics-preferences-heading" className={styles.heading}>
          Analytics preferences
        </h2>
        <p className={styles.body}>
          SDR uses PostHog in cookieless in-memory mode on public marketing pages for autocapture,
          heatmaps, masked session replays, and optional surveys. We never set analytics cookies or
          record private waitlist verification or unsubscribe pages. Opting out is remembered in
          this browser for up to 90 days.
        </p>
      </div>
      <output aria-live="polite" className={styles.status}>
        {statusCopy(preference.consent)}
      </output>
      <div className={styles.actions}>
        <PreferenceActions {...preference} />
        <Link to="/privacy" className={styles.link}>
          Privacy policy
        </Link>
      </div>
    </section>
  );
}
