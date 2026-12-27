import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CapabilitiesPage } from "./capabilities";

describe("CapabilitiesPage", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("renders HTTP API, CLI, and MCP capability sections with live synthetic examples", () => {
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
    expect(
      screen.getByText(/https:\/\/sdr\.staleco\.app\/api\/v1\/concepts\/hash-table/),
    ).toBeInTheDocument();
    expect(screen.getByText(/https:\/\/sdr\.staleco\.app\/mcp/)).toBeInTheDocument();
    expect(screen.queryByText(/api\.sdr\.example|sdr-mcp/)).toBeNull();
    expect(screen.queryByRole("link", { name: /sign in to mint scoped keys/i })).toBeNull();
    expect(screen.getByRole("link", { name: /join waitlist/i })).toHaveAttribute(
      "href",
      "#waitlist",
    );
  });

  it("renders sign-in and external docs CTAs when configured", () => {
    vi.stubEnv("VITE_AUTH_ENABLED", "true");
    vi.stubEnv("VITE_DOCS_URL", "https://sdr.staleco.com/docs");
    render(<CapabilitiesPage />);
    expect(screen.getByRole("link", { name: /sign in to mint scoped keys/i })).toHaveAttribute(
      "href",
      "http://127.0.0.1:5177/sign-in?product=sdr&destination=dashboard",
    );
    expect(screen.getByRole("link", { name: /read full docs/i })).toHaveAttribute(
      "href",
      "https://sdr.staleco.com/docs",
    );
  });
});
