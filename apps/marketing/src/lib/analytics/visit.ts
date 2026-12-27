import type { AnalyticsConsent } from "./consent";
import { type Interaction, marketingPage } from "./events";
import {
  type PostHogLoader,
  createPostHogRuntime,
  isPrivateAnalyticsPath,
  readPostHogConfig,
} from "./posthog";
import { createAnalyticsPreferences } from "./preferences";

export function isAnalyticsOptedOut(consent: AnalyticsConsent | undefined): boolean {
  return consent?.state === "refused" || consent?.state === "withdrawn";
}

export function createVisit(
  location: () => { pathname: string; searchStr: string },
  options: { readonly load?: PostHogLoader } = {},
) {
  const config = readPostHogConfig();
  if (!config) return;

  const store = createAnalyticsPreferences();
  const runtime = createPostHogRuntime(config, {
    load: options.load,
    currentPathname: () => location().pathname,
  });
  let currentPath = location().pathname;
  let currentConsent: AnalyticsConsent = store.read();

  function sync() {
    if (isPrivateAnalyticsPath(currentPath)) {
      runtime.pauseForPrivateRoute();
      return;
    }
    if (isAnalyticsOptedOut(currentConsent)) {
      runtime.optOut();
      return;
    }
    runtime.activate(currentPath);
  }

  function setConsent(choice: AnalyticsConsent) {
    currentConsent = choice;
    sync();
  }

  function navigate(pathname: string) {
    currentPath = pathname;
    sync();
  }

  function track(interaction: Interaction, consent: AnalyticsConsent) {
    currentConsent = consent;
    if (isPrivateAnalyticsPath(currentPath) || isAnalyticsOptedOut(consent)) return;
    const page = marketingPage(currentPath);
    if (!page || page === "verify") return;
    const saved = store.read();
    if (isAnalyticsOptedOut(saved)) {
      currentConsent = saved;
      runtime.optOut();
      return saved;
    }
    runtime.capture(interaction, page);
  }

  return { store, track, navigate, setConsent, dispose: runtime.dispose };
}
