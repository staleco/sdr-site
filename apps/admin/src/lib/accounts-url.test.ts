// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { buildAdminSignInUrl, resolveAccountsUrl } from "./accounts-url";

afterEach(() => vi.unstubAllEnvs());

it("rejects local and insecure accounts destinations in deployed Admin builds", () => {
  vi.stubEnv("DEV", false);
  for (const value of [
    undefined,
    "https://localhost",
    "https://accounts.localhost",
    "https://127.0.0.1",
    "http://accounts.example",
    "https://user@accounts.example",
  ]) {
    vi.stubEnv("VITE_ACCOUNTS_URL", value);
    expect(resolveAccountsUrl()).toBeUndefined();
    expect(() => buildAdminSignInUrl()).toThrow("Admin sign-in is not configured");
  }
  vi.stubEnv("VITE_ACCOUNTS_URL", "https://auth.staleco.com");
  expect(buildAdminSignInUrl()).toBe("https://auth.staleco.com/sign-in");
  expect(buildAdminSignInUrl("/")).toBe(
    "https://auth.staleco.com/sign-in?product=sdr-admin&destination=home",
  );
  expect(buildAdminSignInUrl("/waitlist")).toBe(
    "https://auth.staleco.com/sign-in?product=sdr-admin&destination=waitlist",
  );
  expect(buildAdminSignInUrl("/accounts")).toBe(
    "https://auth.staleco.com/sign-in?product=sdr-admin&destination=accounts",
  );
  for (const path of [
    "/users",
    "//other.example",
    "/waitlist?private=1#frag",
    "/accounts?private=1#frag",
  ]) {
    expect(buildAdminSignInUrl(path)).toBe(
      "https://auth.staleco.com/sign-in?product=sdr-admin&destination=home",
    );
  }
});

it("defaults local dev auth origin to 127.0.0.1:5177", () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_ACCOUNTS_URL", "");
  expect(resolveAccountsUrl()).toBe("http://127.0.0.1:5177");
});
