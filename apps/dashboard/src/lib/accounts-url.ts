import { normalizeDeviceUserCode } from "@staleco/sdr-api-client/dashboard";

function publicUrl(rawValue?: string) {
  const candidate = rawValue?.trim();
  if (!candidate) return;
  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password || !["http:", "https:"].includes(parsed.protocol)) {
      return;
    }
    return parsed;
  } catch {
    return;
  }
}

function deployedUrl(rawValue?: string) {
  const parsed = publicUrl(rawValue);
  if (!parsed) return;
  if (
    !import.meta.env.DEV &&
    (parsed.protocol !== "https:" ||
      !/\.[a-z]{2,}$/.test(parsed.hostname) ||
      parsed.hostname.endsWith(".localhost"))
  ) {
    return;
  }
  return parsed;
}

export function resolveAccountsUrl(
  rawValue: string | undefined = import.meta.env.VITE_ACCOUNTS_URL,
) {
  const parsed = deployedUrl(rawValue);
  if (!parsed) return import.meta.env.DEV ? "http://127.0.0.1:5177" : undefined;
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

export type AccountView =
  | "profile"
  | "security"
  | "emails"
  | "providers"
  | "password"
  | "mfa"
  | "sessions"
  | "github"
  | "google";

type AuthManageView =
  | "profile"
  | "security"
  | "emails"
  | "providers"
  | "password"
  | "mfa"
  | "sessions";

export type DashboardDestination = "dashboard" | "settings" | "keys" | "usage" | "device";

function toAuthManageView(view: AccountView): AuthManageView {
  return view === "github" || view === "google" ? "providers" : view;
}

export function dashboardDestination(pathname: string): DashboardDestination {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  switch (normalized) {
    case "/settings":
      return "settings";
    case "/keys":
    case "/keys/new":
      return "keys";
    case "/usage":
      return "usage";
    case "/auth/device":
      return "device";
    default:
      return "dashboard";
  }
}

export function manageUrl(view: AccountView, theme: "dark" | "light" | "system") {
  const base = resolveAccountsUrl();
  if (!base) return;
  const params = new URLSearchParams({
    view: toAuthManageView(view),
    product: "sdr",
    destination: "settings",
    theme,
  });
  return `${base}/manage?${params}`;
}

export function dashboardSignInUrl(pathname: string, searchStr?: string) {
  const destination = dashboardDestination(pathname);
  const rawCode =
    destination === "device" && searchStr
      ? (new URLSearchParams(searchStr).get("code") ?? undefined)
      : undefined;
  return buildAccountsSignInUrl(destination, undefined, rawCode);
}

export function isAuthEnabled(flag: string | undefined = import.meta.env.VITE_AUTH_ENABLED) {
  return flag === "true";
}

function resolveMarketingUrl() {
  const base =
    import.meta.env.VITE_MARKETING_URL || (import.meta.env.DEV ? "http://127.0.0.1:5173" : "");
  return deployedUrl(base);
}

export function documentationUrl(rawDocsUrl: string | undefined = import.meta.env.VITE_DOCS_URL) {
  const configured = deployedUrl(rawDocsUrl);
  if (configured) return configured.origin + configured.pathname.replace(/\/+$/, "");
  const url = resolveMarketingUrl();
  return url && new URL("/docs", url).href;
}

export function waitlistUrl() {
  const url = resolveMarketingUrl();
  return url && new URL("/#waitlist", url).href;
}

export function legalUrls() {
  const url = resolveMarketingUrl();
  if (!url) return;
  return {
    privacy: new URL("/privacy", url).href,
    terms: new URL("/terms", url).href,
    cookies: new URL("/cookies", url).href,
    acceptableUse: new URL("/acceptable-use", url).href,
  };
}

export function buildAccountsSignInUrl(
  destination?: DashboardDestination,
  rawBase?: string,
  deviceCode?: string,
): string {
  const base = resolveAccountsUrl(rawBase);
  if (!base) throw new Error("Dashboard sign-in is not configured");
  const signInUrl = new URL(`${base}/sign-in`);
  if (destination) {
    signInUrl.searchParams.set("product", "sdr");
    signInUrl.searchParams.set("destination", destination);
    if (destination === "device" && deviceCode) {
      const normalized = normalizeDeviceUserCode(deviceCode);
      if (normalized) signInUrl.searchParams.set("code", normalized);
    }
  }
  return signInUrl.toString();
}
