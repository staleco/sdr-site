export function resolveAccountsUrl(rawValue?: string) {
  const fallback = import.meta.env.DEV ? "http://127.0.0.1:5177" : undefined;
  const candidate = rawValue?.trim();
  if (!candidate) return fallback;

  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password || !["http:", "https:"].includes(parsed.protocol))
      return fallback;
    if (
      !import.meta.env.DEV &&
      (parsed.protocol !== "https:" ||
        !/\.[a-z]{2,}$/.test(parsed.hostname) ||
        parsed.hostname.endsWith(".localhost"))
    )
      return;
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}

export function isMarketingSignInEnabled(
  flag: string | undefined = import.meta.env.VITE_MARKETING_SIGN_IN,
) {
  return flag === "true";
}

export function buildAccountsHref(
  path: "/" | "/sign-in" = "/",
  rawBase: string | undefined = import.meta.env.VITE_ACCOUNTS_URL,
  enabled: boolean = isMarketingSignInEnabled(),
) {
  if (!enabled) return;
  const base = resolveAccountsUrl(rawBase);
  if (!base) return;
  if (path === "/") return base;
  const signInUrl = new URL(`${base}/sign-in`);
  signInUrl.searchParams.set("product", "sdr");
  signInUrl.searchParams.set("destination", "dashboard");
  return signInUrl.toString();
}
