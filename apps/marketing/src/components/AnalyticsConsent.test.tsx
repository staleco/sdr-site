import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ANALYTICS_POLICY_VERSION,
  ANALYTICS_PREFERENCE_KEY,
  createAnalyticsPreferences,
} from "../lib/analytics/preferences";
import { AnalyticsConsent, usePreference } from "./AnalyticsConsent";

async function renderPreferences(store = createAnalyticsPreferences()) {
  const apply = vi.fn();
  function Preferences() {
    return <AnalyticsConsent preference={usePreference(store, apply)} />;
  }
  const router = createRouter({
    routeTree: createRootRoute({ component: Preferences }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return apply;
}

describe("AnalyticsConsent", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("starts active in cookieless mode and persists opt-out until re-enabled", async () => {
    const apply = await renderPreferences();

    expect(
      screen.getByRole("heading", { level: 2, name: "Analytics preferences" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/cookieless in-memory mode/i);
    expect(localStorage.getItem(ANALYTICS_PREFERENCE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Opt out of analytics" }));
    expect(screen.getByRole("status")).toHaveTextContent(/opted out/i);
    const stored = localStorage.getItem(ANALYTICS_PREFERENCE_KEY);
    expect(stored).not.toBeNull();
    expect(JSON.parse(stored ?? "null")).toEqual({
      state: "withdrawn",
      policyVersion: ANALYTICS_POLICY_VERSION,
      expiresAt: expect.any(Number),
    });
    expect(apply).toHaveBeenLastCalledWith({ state: "withdrawn" });

    fireEvent.click(screen.getByRole("button", { name: "Re-enable analytics" }));
    expect(screen.getByRole("status")).toHaveTextContent(/cookieless in-memory mode/i);
    expect(createAnalyticsPreferences().read().state).toBe("granted");
  });

  it("links to the privacy notice from preferences", async () => {
    await renderPreferences();
    expect(screen.getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
      "href",
      "/privacy",
    );
  });

  it("honors an opt-out saved in a second tab", async () => {
    await renderPreferences();
    createAnalyticsPreferences().withdraw();
    fireEvent(window, new StorageEvent("storage", { key: ANALYTICS_PREFERENCE_KEY }));
    expect(screen.getByRole("status")).toHaveTextContent(/opted out/i);
  });

  it("allows opting out for the current visit when browser storage is unavailable", async () => {
    const apply = await renderPreferences(createAnalyticsPreferences({ storage: null }));
    expect(screen.getByRole("status")).toHaveTextContent(/opt out for this visit/i);
    fireEvent.click(screen.getByRole("button", { name: "Opt out of analytics" }));
    expect(screen.getByRole("status")).toHaveTextContent(/opted out/i);
    expect(apply).toHaveBeenLastCalledWith({ state: "withdrawn" });
    fireEvent(window, new Event("focus"));
    expect(screen.getByRole("status")).toHaveTextContent(/opted out/i);
  });
});
