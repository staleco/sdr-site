import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { StrictMode } from "react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANALYTICS_PREFERENCE_KEY, createAnalyticsPreferences } from "../lib/analytics/preferences";
import { routeTree } from "../routeTree.gen";

const mockPostHog = vi.hoisted(() => ({
  init: vi.fn(),
  capture: vi.fn(),
  opt_in_capturing: vi.fn(),
  opt_out_capturing: vi.fn(),
  startSessionRecording: vi.fn(),
  stopSessionRecording: vi.fn(),
  reset: vi.fn(),
}));

vi.mock("posthog-js/full/no-external", () => ({
  default: mockPostHog,
}));

const token = "phc_syntheticprojecttoken";

async function visit(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createRouter({ routeTree, history });
  const view = render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
  await screen.findByRole("heading", { level: 1 });
  return { router, unmount: view.unmount };
}

function submit(email: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "Email address" }), {
    target: { value: email },
  });
  fireEvent.click(screen.getByRole("button", { name: "Join Waitlist" }));
}

describe("marketing PostHog SDK integration", () => {
  afterAll(() => ScrollTrigger.disable());

  beforeEach(() => {
    vi.stubEnv("VITE_WAITLIST_INTAKE", undefined);
    vi.stubEnv("VITE_MARKETING_ANALYTICS", "true");
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", token);
    vi.stubEnv("VITE_POSTHOG_REGION", "us");
    HTMLElement.prototype.scrollIntoView = vi.fn();
    for (const fn of Object.values(mockPostHog)) fn.mockClear();
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    ["VITE_MARKETING_ANALYTICS", undefined],
    ["VITE_MARKETING_ANALYTICS", "false"],
    ["VITE_POSTHOG_PROJECT_TOKEN", "private-token"],
    ["VITE_POSTHOG_REGION", "https://example.test"],
  ])("stays dormant with invalid configuration: %s = %s", async (key, value) => {
    vi.stubEnv(key, value);
    const storage = vi.spyOn(Storage.prototype, "getItem");
    await visit("/access");
    submit("guest@example.test");
    expect(storage).not.toHaveBeenCalledWith(ANALYTICS_PREFERENCE_KEY);
    expect(mockPostHog.init).not.toHaveBeenCalled();
    expect(mockPostHog.capture).not.toHaveBeenCalled();
  });

  it("starts cookieless PostHog automatically on public pages without a banner and captures safe custom events", async () => {
    await visit("/");
    expect(screen.queryByRole("heading", { name: /allow optional analytics/i })).toBeNull();
    await waitFor(() => expect(mockPostHog.init).toHaveBeenCalledOnce());
    expect(mockPostHog.init).toHaveBeenCalledWith(
      token,
      expect.objectContaining({
        api_host: "https://us.i.posthog.com",
        persistence: "memory",
        disable_external_dependency_loading: true,
        autocapture: true,
        capture_heatmaps: true,
        disable_surveys: false,
        session_recording: expect.objectContaining({ maskAllInputs: true }),
      }),
    );

    submit("invalid");
    submit("guest@example.test");
    expect(mockPostHog.capture).toHaveBeenCalledWith("waitlist_registration_failed", {
      source: "marketing",
      page: "home",
      reason: "invalid",
    });
    expect(mockPostHog.capture).toHaveBeenCalledWith("waitlist_registration_failed", {
      source: "marketing",
      page: "home",
      reason: "unavailable",
    });
    expect(JSON.stringify(mockPostHog.capture.mock.calls)).not.toMatch(/guest|example\.test/i);
  });

  it("honors opt-out on /cookies and stops session recording immediately", async () => {
    await visit("/cookies");
    await waitFor(() => expect(mockPostHog.init).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("button", { name: "Opt out of analytics" }));
    expect(mockPostHog.stopSessionRecording).toHaveBeenCalled();
    expect(mockPostHog.opt_out_capturing).toHaveBeenCalled();
    expect(mockPostHog.reset).toHaveBeenCalled();
    expect(createAnalyticsPreferences().read().state).toBe("withdrawn");
  });

  it("never initializes PostHog when previously opted out or on private /verify and /unsubscribe routes", async () => {
    createAnalyticsPreferences().withdraw();
    const first = await visit("/");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mockPostHog.init).not.toHaveBeenCalled();
    first.unmount();

    localStorage.clear();
    const second = await visit("/verify");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mockPostHog.init).not.toHaveBeenCalled();
    second.unmount();

    const third = await visit("/unsubscribe");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mockPostHog.init).not.toHaveBeenCalled();
    third.unmount();
  });
});
