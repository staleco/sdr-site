import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAccountsHref, isMarketingSignInEnabled, resolveAccountsUrl } from "./accounts-url";

describe("accounts-url", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("hides sign-in and portal hrefs by default until VITE_MARKETING_SIGN_IN is true", () => {
    vi.stubEnv("VITE_ACCOUNTS_URL", "https://auth.staleco.com");
    for (const flag of [undefined, "", "false", "1", "TRUE"]) {
      vi.stubEnv("VITE_MARKETING_SIGN_IN", flag);
      expect(isMarketingSignInEnabled()).toBe(false);
      expect(buildAccountsHref("/sign-in")).toBeUndefined();
      expect(buildAccountsHref("/")).toBeUndefined();
    }
    vi.stubEnv("VITE_MARKETING_SIGN_IN", "true");
    expect(isMarketingSignInEnabled()).toBe(true);
    expect(buildAccountsHref("/sign-in")).toBe(
      "https://auth.staleco.com/sign-in?product=sdr&destination=dashboard",
    );
  });

  it("only links to configured HTTPS accounts hosts in deployed builds when enabled", () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_MARKETING_SIGN_IN", "true");
    for (const base of [
      undefined,
      "http://localhost:5174",
      "https://127.0.0.1",
      "https://accounts.localhost",
      "http://accounts.example",
      "https://user@accounts.example",
    ]) {
      vi.stubEnv("VITE_ACCOUNTS_URL", base);
      expect(buildAccountsHref("/sign-in")).toBeUndefined();
      expect(buildAccountsHref("/")).toBeUndefined();
    }
    vi.stubEnv("VITE_ACCOUNTS_URL", "https://auth.staleco.com");
    expect(buildAccountsHref("/sign-in")).toBe(
      "https://auth.staleco.com/sign-in?product=sdr&destination=dashboard",
    );
  });

  it("falls back to 127.0.0.1:5177 when unset or invalid in dev", () => {
    expect(resolveAccountsUrl(undefined)).toBe("http://127.0.0.1:5177");
    expect(resolveAccountsUrl("")).toBe("http://127.0.0.1:5177");
    expect(resolveAccountsUrl("javascript:alert(1)")).toBe("http://127.0.0.1:5177");
    expect(resolveAccountsUrl("not-a-url")).toBe("http://127.0.0.1:5177");
  });

  it("normalizes valid http/https origins and builds route hrefs when enabled", () => {
    vi.stubEnv("VITE_MARKETING_SIGN_IN", "true");
    expect(resolveAccountsUrl("https://auth.staleco.com///")).toBe("https://auth.staleco.com");
    expect(buildAccountsHref("/sign-in", "https://auth.staleco.com/")).toBe(
      "https://auth.staleco.com/sign-in?product=sdr&destination=dashboard",
    );
    expect(buildAccountsHref("/", "https://auth.staleco.com")).toBe("https://auth.staleco.com");
  });
});
