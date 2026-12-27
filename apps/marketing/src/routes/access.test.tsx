import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAccountsHref } from "../lib/accounts-url";
import { AccessPage } from "./access";

describe("AccessPage", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("explains account-gated onboarding and hides dashboard sign-in by default", () => {
    vi.stubEnv("VITE_ACCOUNTS_URL", "https://auth.staleco.com");
    render(<AccessPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /account-gated access built for clean key hygiene/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/one-time secret reveal/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /sign in to dashboard/i })).toBeNull();
  });

  it("links to dashboard sign-in when VITE_AUTH_ENABLED is enabled", () => {
    vi.stubEnv("VITE_AUTH_ENABLED", "true");
    render(<AccessPage />);

    expect(screen.getByRole("link", { name: /sign in to dashboard/i })).toHaveAttribute(
      "href",
      "http://127.0.0.1:5177/sign-in?product=sdr&destination=dashboard",
    );
  });

  it("omits sign-in links in production when auth is unconfigured or unsafe", () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_AUTH_ENABLED", "true");
    for (const value of [
      undefined,
      "",
      "http://accounts.example",
      "https://accounts.localhost",
      "https://user@accounts.example",
    ]) {
      expect(buildAccountsHref("/sign-in", value)).toBeUndefined();
    }
    vi.stubEnv("VITE_ACCOUNTS_URL", "");
    render(<AccessPage />);
    expect(screen.queryByRole("link", { name: /sign in to dashboard/i })).toBeNull();

    expect(buildAccountsHref("/sign-in", "https://auth.staleco.com/")).toBe(
      "https://auth.staleco.com/sign-in?product=sdr&destination=dashboard",
    );
  });
});
