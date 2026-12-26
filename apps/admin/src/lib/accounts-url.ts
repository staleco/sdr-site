export type AdminDestination = "home" | "waitlist" | "accounts";

function adminDestination(pathname: string): AdminDestination {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === "/waitlist") return "waitlist";
  if (normalized === "/accounts") return "accounts";
  return "home";
}

export function resolveAccountsUrl(
  rawValue: string | undefined = import.meta.env.VITE_ACCOUNTS_URL,
) {
  const candidate = rawValue?.trim();
  if (!candidate) return import.meta.env.DEV ? "http://127.0.0.1:5177" : undefined;

  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password) return;
    if (
      !import.meta.env.DEV &&
      (!/\.[a-z]{2,}$/.test(parsed.hostname) || parsed.hostname.endsWith(".localhost"))
    )
      return;
    const local = import.meta.env.DEV && ["localhost", "127.0.0.1"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !(local && parsed.protocol === "http:")) return;
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return;
  }
}

export function buildAdminSignInUrl(pathname?: string): string {
  const base = resolveAccountsUrl();
  if (!base) throw new Error("Admin sign-in is not configured");
  const signInUrl = new URL(`${base}/sign-in`);
  if (pathname) {
    signInUrl.searchParams.set("product", "sdr-admin");
    signInUrl.searchParams.set("destination", adminDestination(pathname));
  }
  return signInUrl.toString();
}
