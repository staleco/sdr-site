import type { PostHog, PostHogConfig } from "posthog-js";
import type { Interaction, MarketingPage } from "./events";

const API_HOSTS = {
  eu: "https://eu.i.posthog.com",
  us: "https://us.i.posthog.com",
} as const;

export interface PostHogClientConfig {
  readonly token: string;
  readonly region: "eu" | "us";
  readonly apiHost: (typeof API_HOSTS)[keyof typeof API_HOSTS];
}

export type PostHogClientLike = Pick<
  PostHog,
  | "init"
  | "capture"
  | "opt_in_capturing"
  | "opt_out_capturing"
  | "startSessionRecording"
  | "stopSessionRecording"
  | "reset"
>;

export type PostHogLoader = () => Promise<PostHogClientLike>;

const PRIVATE_PREFIXES = ["/verify", "/unsubscribe"] as const;

export function isPrivateAnalyticsPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, "");
  return PRIVATE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}

export function readPostHogConfig(): PostHogClientConfig | undefined {
  if (import.meta.env.VITE_MARKETING_ANALYTICS !== "true") return;
  const token: unknown = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
  const region: unknown = import.meta.env.VITE_POSTHOG_REGION;
  if (typeof token !== "string" || !/^phc_[a-zA-Z0-9]{16,128}$/.test(token)) return;
  if (region !== "eu" && region !== "us") return;
  return { token, region, apiHost: API_HOSTS[region] };
}

export function buildPostHogInitOptions(
  apiHost: string,
  currentPathname: () => string = () =>
    typeof window !== "undefined" ? window.location.pathname : "",
): Partial<PostHogConfig> {
  return {
    api_host: apiHost,
    defaults: "2026-08-30",
    persistence: "memory",
    person_profiles: "identified_only",
    disable_external_dependency_loading: true,
    disable_capture_url_hashes: true,
    autocapture: true,
    capture_pageview: "history_change",
    capture_pageleave: "if_capture_pageview",
    capture_heatmaps: true,
    capture_dead_clicks: false,
    disable_surveys: false,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "[data-ph-mask]",
    },
    property_denylist: ["$ip"],
    before_send: (event) => {
      if (!event) return null;
      const eventPath =
        typeof event.properties?.$pathname === "string" ? event.properties.$pathname : "";
      if (isPrivateAnalyticsPath(currentPathname()) || isPrivateAnalyticsPath(eventPath)) {
        return null;
      }
      if (event.properties && "$ip" in event.properties) {
        const { $ip: _droppedIp, ...rest } = event.properties;
        return { ...event, properties: rest };
      }
      return event;
    },
  };
}

function customEventProperties(interaction: Interaction, page: MarketingPage) {
  const base = { source: "marketing", page } as const;
  switch (interaction.name) {
    case "marketing_navigation_clicked":
      return { ...base, target: interaction.target };
    case "waitlist_cta_clicked":
      return { ...base, placement: interaction.placement };
    case "waitlist_registration_failed":
      return { ...base, reason: interaction.reason };
    default:
      return base;
  }
}

export const loadBundledPostHog: PostHogLoader = () =>
  import("posthog-js/full/no-external").then((module) => module.default as PostHogClientLike);

export interface MarketingPostHogRuntime {
  readonly activate: (pathname: string) => void;
  readonly pauseForPrivateRoute: () => void;
  readonly optOut: () => void;
  readonly capture: (interaction: Interaction, page: MarketingPage) => void;
  readonly dispose: () => void;
}

export function createPostHogRuntime(
  config: PostHogClientConfig,
  options: {
    readonly load?: PostHogLoader;
    readonly currentPathname?: () => string;
  } = {},
): MarketingPostHogRuntime {
  const load = options.load ?? loadBundledPostHog;
  const currentPathname = options.currentPathname;
  let client: PostHogClientLike | undefined;
  let initialized = false;
  let loading = false;
  let active = false;
  let optedOut = false;

  function applyState() {
    if (!client || !initialized) return;
    if (optedOut || !active) {
      client.stopSessionRecording();
      client.opt_out_capturing();
      if (optedOut) client.reset();
      return;
    }
    client.opt_in_capturing();
    client.startSessionRecording();
  }

  function ensureLoaded() {
    if (client || loading || optedOut || !active) return;
    loading = true;
    void load()
      .then((loaded) => {
        loading = false;
        if (optedOut || !active) return;
        client = loaded;
        if (!initialized) {
          client.init(config.token, buildPostHogInitOptions(config.apiHost, currentPathname));
          initialized = true;
        }
        applyState();
      })
      .catch(() => {
        loading = false;
      });
  }

  return {
    activate(pathname: string) {
      if (isPrivateAnalyticsPath(pathname)) {
        active = false;
        applyState();
        return;
      }
      optedOut = false;
      active = true;
      if (initialized) applyState();
      else ensureLoaded();
    },
    pauseForPrivateRoute() {
      active = false;
      applyState();
    },
    optOut() {
      optedOut = true;
      active = false;
      applyState();
    },
    capture(interaction: Interaction, page: MarketingPage) {
      if (optedOut || !active || !client || !initialized) return;
      if (interaction.name === "marketing_page_viewed") return;
      if (page === "verify") return;
      client.capture(interaction.name, customEventProperties(interaction, page));
    },
    dispose() {
      active = false;
      applyState();
    },
  };
}
