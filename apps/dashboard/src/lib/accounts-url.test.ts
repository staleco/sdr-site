// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  buildAccountsSignInUrl,
  dashboardSignInUrl,
  documentationUrl,
  isAuthEnabled,
  legalUrls,
  manageUrl,
  resolveAccountsUrl,
  waitlistUrl,
} from "./accounts-url";

afterEach(() => vi.unstubAllEnvs());

it("rejects missing, local and insecure destinations in deployed Dashboard builds", () => {
  vi.stubEnv("DEV", false);
  for (const value of [
    undefined,
    "",
    "javascript:alert(1)",
    "https://localhost",
    "https://accounts.localhost",
    "https://127.0.0.1",
    "http://accounts.example.com",
    "https://user@accounts.example.com",
  ]) {
    vi.stubEnv("VITE_ACCOUNTS_URL", value);
    vi.stubEnv("VITE_MARKETING_URL", value);
    vi.stubEnv("VITE_DOCS_URL", value);
    expect(resolveAccountsUrl()).toBeUndefined();
    expect(manageUrl("profile", "dark")).toBeUndefined();
    expect(documentationUrl()).toBeUndefined();
    expect(waitlistUrl()).toBeUndefined();
    expect(legalUrls()).toBeUndefined();
    expect(() => buildAccountsSignInUrl()).toThrow("Dashboard sign-in is not configured");
  }
});

it("builds Dashboard sign-in, settings management and documentation links cleanly", () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_ACCOUNTS_URL", "https://auth.staleco.com/");
  vi.stubEnv("VITE_MARKETING_URL", "https://sdr.staleco.com");

  expect(resolveAccountsUrl()).toBe("https://auth.staleco.com");
  expect(documentationUrl()).toBe("https://sdr.staleco.com/docs");
  expect(documentationUrl("https://docs.staleco.com/guide/")).toBe(
    "https://docs.staleco.com/guide",
  );
  expect(waitlistUrl()).toBe("https://sdr.staleco.com/#waitlist");
  expect(legalUrls()).toEqual({
    privacy: "https://sdr.staleco.com/privacy",
    terms: "https://sdr.staleco.com/terms",
    cookies: "https://sdr.staleco.com/cookies",
    acceptableUse: "https://sdr.staleco.com/acceptable-use",
  });
  expect(buildAccountsSignInUrl()).toBe("https://auth.staleco.com/sign-in");

  for (const [pathname, expectedDestination] of [
    ["/", "dashboard"],
    ["/settings", "settings"],
    ["/settings/", "settings"],
    ["/keys", "keys"],
    ["/keys/new", "keys"],
    ["/usage", "usage"],
    ["/auth/device", "device"],
    ["/auth/device/", "device"],
    ["/unknown", "dashboard"],
    ["//external.example.com", "dashboard"],
  ] as const) {
    const url = new URL(dashboardSignInUrl(pathname));
    expect(url.origin + url.pathname).toBe("https://auth.staleco.com/sign-in");
    expect(url.searchParams.get("product")).toBe("sdr");
    expect(url.searchParams.get("destination")).toBe(expectedDestination);
    expect(url.searchParams.has("redirect_url")).toBe(false);
    expect(url.searchParams.has("code")).toBe(false);
  }

  expect(dashboardSignInUrl("/auth/device", "?code=abcd-efgh")).toBe(
    "https://auth.staleco.com/sign-in?product=sdr&destination=device&code=ABCD-EFGH",
  );
  expect(dashboardSignInUrl("/auth/device", "?code=a1b2c3d4")).toBe(
    "https://auth.staleco.com/sign-in?product=sdr&destination=device&code=A1B2-C3D4",
  );
  expect(dashboardSignInUrl("/auth/device", "?code=https://evil.example")).toBe(
    "https://auth.staleco.com/sign-in?product=sdr&destination=device",
  );
  expect(dashboardSignInUrl("/keys", "?code=ABCD-EFGH")).toBe(
    "https://auth.staleco.com/sign-in?product=sdr&destination=keys",
  );

  for (const [view, expectedView] of [
    ["profile", "profile"],
    ["security", "security"],
    ["emails", "emails"],
    ["password", "password"],
    ["mfa", "mfa"],
    ["sessions", "sessions"],
    ["providers", "providers"],
    ["github", "providers"],
    ["google", "providers"],
  ] as const) {
    expect(manageUrl(view, "light")).toBe(
      `https://auth.staleco.com/manage?view=${expectedView}&product=sdr&destination=settings&theme=light`,
    );
  }
});

it("defaults local dev origins to 127.0.0.1 ports", () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_ACCOUNTS_URL", "");
  vi.stubEnv("VITE_MARKETING_URL", "");
  vi.stubEnv("VITE_DOCS_URL", "");
  expect(resolveAccountsUrl()).toBe("http://127.0.0.1:5177");
  expect(documentationUrl()).toBe("http://127.0.0.1:5173/docs");
  expect(waitlistUrl()).toBe("http://127.0.0.1:5173/#waitlist");
});

it("defaults VITE_AUTH_ENABLED to false unless explicitly set to true", () => {
  for (const flag of [undefined, "", "false", "1", "TRUE"]) {
    vi.stubEnv("VITE_AUTH_ENABLED", flag);
    expect(isAuthEnabled()).toBe(false);
  }
  vi.stubEnv("VITE_AUTH_ENABLED", "true");
  expect(isAuthEnabled()).toBe(true);
});
