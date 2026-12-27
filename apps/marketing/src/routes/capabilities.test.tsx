import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CapabilitiesPage } from "./capabilities";

describe("CapabilitiesPage", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("renders HTTP API, CLI, and MCP capability sections without sign-in CTA by default", () => {
    render(<CapabilitiesPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /one decision-oriented catalog, three ways to query it/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Authenticated HTTP API" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Offline-First Go + Charm CLI" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Scoped MCP Server" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /sign in to mint scoped keys/i })).toBeNull();
  });

  it("renders the sign-in CTA when VITE_MARKETING_SIGN_IN is enabled", () => {
    vi.stubEnv("VITE_MARKETING_SIGN_IN", "true");
    render(<CapabilitiesPage />);
    expect(screen.getByRole("link", { name: /sign in to mint scoped keys/i })).toHaveAttribute(
      "href",
      "http://127.0.0.1:5177/sign-in?product=sdr&destination=dashboard",
    );
  });
});
