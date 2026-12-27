import { afterEach, describe, expect, it, vi } from "vitest";
import { discoveryProperties } from "./discovery";
import { registrationFailure } from "./events";
import {
  type PostHogClientLike,
  buildPostHogInitOptions,
  createPostHogRuntime,
  isPrivateAnalyticsPath,
  readPostHogConfig,
} from "./posthog";

function mockClient(): PostHogClientLike {
  return {
    init: vi.fn(),
    capture: vi.fn(),
    opt_in_capturing: vi.fn(),
    opt_out_capturing: vi.fn(),
    startSessionRecording: vi.fn(),
    stopSessionRecording: vi.fn(),
    reset: vi.fn(),
  };
}

describe("PostHog SDK runtime", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("reduces referring URLs, campaign tags and user agents to known categories", () => {
    const metadata = discoveryProperties(
      "?utm_source=github&utm_medium=referral&utm_campaign=early-access&utm_content=post&utm_term=mcp",
      "https://www.github.com/private?access_token=synthetic#private",
      "Android 14 Chrome/121.0 Mobile Safari/537.36",
    );
    expect(metadata).toEqual({
      utm_source: "github",
      utm_medium: "referral",
      utm_campaign: "early-access",
      utm_content: "post",
      utm_term: "mcp",
      referring_domain: "github.com",
      device_category: "mobile",
      browser_family: "chrome",
      os_family: "android",
    });
  });

  it("validates env config and identifies private waitlist link paths", () => {
    expect(readPostHogConfig()).toBeUndefined();
    vi.stubEnv("VITE_MARKETING_ANALYTICS", "true");
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "phc_syntheticprojecttoken");
    vi.stubEnv("VITE_POSTHOG_REGION", "us");
    expect(readPostHogConfig()).toEqual({
      token: "phc_syntheticprojecttoken",
      region: "us",
      apiHost: "https://us.i.posthog.com",
    });

    expect(isPrivateAnalyticsPath("/verify")).toBe(true);
    expect(isPrivateAnalyticsPath("/verify/abc")).toBe(true);
    expect(isPrivateAnalyticsPath("/unsubscribe/")).toBe(true);
    expect(isPrivateAnalyticsPath("/")).toBe(false);
    expect(isPrivateAnalyticsPath("/capabilities")).toBe(false);
  });

  it("initializes pre-bundled posthog-js in cookieless memory mode with masked inputs and private route filtering", async () => {
    let pathname = "/";
    const client = mockClient();
    const load = vi.fn(async () => client);
    const runtime = createPostHogRuntime(
      {
        token: "phc_syntheticprojecttoken",
        region: "us",
        apiHost: "https://us.i.posthog.com",
      },
      { load, currentPathname: () => pathname },
    );

    runtime.activate("/");
    await Promise.resolve();

    expect(load).toHaveBeenCalledOnce();
    expect(client.init).toHaveBeenCalledWith(
      "phc_syntheticprojecttoken",
      expect.objectContaining({
        api_host: "https://us.i.posthog.com",
        persistence: "memory",
        person_profiles: "identified_only",
        disable_external_dependency_loading: true,
        disable_capture_url_hashes: true,
        autocapture: true,
        capture_heatmaps: true,
        disable_surveys: false,
        session_recording: expect.objectContaining({ maskAllInputs: true }),
      }),
    );

    runtime.capture(registrationFailure("unavailable"), "home");
    expect(client.capture).toHaveBeenCalledWith("waitlist_registration_failed", {
      source: "marketing",
      page: "home",
      reason: "unavailable",
    });

    pathname = "/verify";
    runtime.pauseForPrivateRoute();
    expect(client.stopSessionRecording).toHaveBeenCalled();
    expect(client.opt_out_capturing).toHaveBeenCalled();

    runtime.optOut();
    expect(client.reset).toHaveBeenCalled();

    const initOptions = buildPostHogInitOptions("https://us.i.posthog.com", () => pathname);
    const beforeSend = initOptions.before_send;
    expect(typeof beforeSend).toBe("function");
    if (typeof beforeSend === "function") {
      expect(
        beforeSend({
          uuid: "test-uuid-1",
          event: "$pageview",
          properties: { $pathname: "/verify", $ip: "1.2.3.4" },
        }),
      ).toBeNull();
      pathname = "/capabilities";
      const sanitized = beforeSend({
        uuid: "test-uuid-2",
        event: "$pageview",
        properties: { $pathname: "/capabilities", $ip: "1.2.3.4" },
      });
      expect(sanitized?.properties).toEqual({ $pathname: "/capabilities" });
    }
  });
});
