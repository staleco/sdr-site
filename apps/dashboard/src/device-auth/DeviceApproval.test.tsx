// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { QueryClient } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardApp } from "../DashboardApp";
import { requireSession } from "../lib/session";

const clerk = vi.hoisted(() => ({
  auth: { isLoaded: true, isSignedIn: true, sessionId: "session_dev", userId: "user_dev" },
  signOut: vi.fn(),
  sessions: vi.fn(),
}));
vi.mock("@clerk/clerk-react", () => ({
  useAuth: () => clerk.auth,
  useUser: () => ({
    user: {
      id: clerk.auth.userId,
      fullName: "Test Developer",
      primaryEmailAddress: { emailAddress: "dev@example.com" },
      externalAccounts: [],
      getSessions: clerk.sessions,
    },
  }),
  useReverification: (fn: unknown) => fn,
  useClerk: () => ({ signOut: clerk.signOut }),
}));

const fetchMock = vi.fn<typeof fetch>();

const activeMe = () =>
  Response.json({
    data: {
      userId: "user_dev",
      account: {
        status: "active",
        tier: "free",
        limits: { maxActiveKeys: 2, requestsPerDay: 10000 },
      },
    },
  });

const pendingSession = {
  userCode: "ABCD-EFGH",
  clientName: "sdr-cli (macOS)",
  requestedScopes: ["concepts:read", "mcp:connect"],
  status: "pending",
  expiresAt: "2026-12-27T12:15:00Z",
};

beforeEach(() => {
  clerk.auth = { isLoaded: true, isSignedIn: true, sessionId: "session_dev", userId: "user_dev" };
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubEnv("VITE_ACCOUNTS_URL", "https://auth.staleco.com");
});

afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
  sessionStorage.clear();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("/auth/device device approval flow", () => {
  it("forwards destination=device with normalized code on sign-in redirect and retains fallback handoff", async () => {
    await expect(
      requireSession(
        { queryClient: new QueryClient(), session: null },
        { pathname: "/auth/device", searchStr: "?code=abcd-efgh" },
      ),
    ).rejects.toMatchObject({
      options: {
        href: "https://auth.staleco.com/sign-in?product=sdr&destination=device&code=ABCD-EFGH",
      },
    });

    fetchMock.mockResolvedValueOnce(activeMe());
    await expect(
      requireSession(
        { queryClient: new QueryClient(), session: clerk.auth },
        { pathname: "/", searchStr: "" },
      ),
    ).rejects.toMatchObject({
      options: { to: "/auth/device", search: { code: "ABCD-EFGH" }, replace: true },
    });
  });

  it(
    "supports direct code entry, prefills session defaults, and approves without exposing any secret",
    { timeout: 10_000 },
    async () => {
      fetchMock.mockImplementation(async (input, init) => {
        const url = String(input);
        if (url === "/api/me") return activeMe();
        if (url === "/api/device-auth/ABCD-EFGH") return Response.json({ data: pendingSession });
        if (url === "/api/device-auth/ABCD-EFGH/approve" && init?.method === "POST") {
          return Response.json({ data: { userCode: "ABCD-EFGH", status: "approved" } });
        }
        return new Response(null, { status: 404 });
      });

      history.replaceState(null, "", "/auth/device");
      render(<DashboardApp />);

      const codeInput = await screen.findByLabelText("Device Code");
      fireEvent.change(codeInput, { target: { value: "abcd efgh" } });
      fireEvent.click(screen.getByRole("button", { name: "Continue" }));

      const labelInput = await screen.findByLabelText("Key Label");
      expect(labelInput).toHaveValue("sdr-cli (macOS)");
      expect(screen.getByRole("checkbox", { name: /concepts:read/ })).toBeChecked();
      expect(screen.getByRole("checkbox", { name: /mcp:connect/ })).toBeChecked();
      expect(screen.getByRole("checkbox", { name: /sdr:write/ })).not.toBeChecked();
      expect(screen.getByRole("radio", { name: "30 days" })).toBeChecked();
      expect(screen.getByText("ABCD-EFGH")).toBeVisible();

      fireEvent.change(labelInput, { target: { value: "Work MacBook CLI" } });
      fireEvent.click(screen.getByRole("checkbox", { name: /sdr:read/ }));
      fireEvent.click(screen.getByRole("radio", { name: "90 days" }));
      fireEvent.click(screen.getByRole("button", { name: "Approve" }));

      expect(
        await screen.findByText(/Approved — you can close this tab and return to your terminal\./i),
      ).toBeVisible();
      const approveCall = fetchMock.mock.calls.find(
        ([url]) => String(url) === "/api/device-auth/ABCD-EFGH/approve",
      );
      expect(approveCall?.[1]?.body).toBe(
        JSON.stringify({
          name: "Work MacBook CLI",
          scopes: ["concepts:read", "mcp:connect", "sdr:read"],
          expiration: "90d",
        }),
      );
      expect(document.body.textContent).not.toMatch(/sdr_live_|sdr_test_/);
    },
  );

  it("denies a pending request cleanly", async () => {
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === "/api/me") return activeMe();
      if (url === "/api/device-auth/ABCD-EFGH") return Response.json({ data: pendingSession });
      if (url === "/api/device-auth/ABCD-EFGH/deny" && init?.method === "POST") {
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 404 });
    });

    history.replaceState(null, "", "/auth/device?code=ABCD-EFGH");
    render(<DashboardApp />);

    await screen.findByLabelText("Key Label");
    fireEvent.click(screen.getByRole("button", { name: "Deny" }));

    expect(await screen.findByText("Login request denied.")).toBeVisible();
  });

  it("shows waitlisted account status on 403 rather than a generic error", async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === "/api/me") {
        return Response.json({
          data: {
            userId: "user_dev",
            account: {
              status: "waitlisted",
              tier: "free",
              limits: { maxActiveKeys: 0, requestsPerDay: 0 },
            },
          },
        });
      }
      return Response.json(
        { error: { code: "forbidden", message: "Account access required" } },
        { status: 403 },
      );
    });

    history.replaceState(null, "", "/auth/device?code=ABCD-EFGH");
    render(<DashboardApp />);

    expect(await screen.findByText("You’re on the waitlist.")).toBeVisible();
  });

  it("links directly to API Keys on 409 active key limit reached and handles 410 expired", async () => {
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === "/api/me") return activeMe();
      if (url === "/api/device-auth/ABCD-EFGH") return Response.json({ data: pendingSession });
      if (url === "/api/device-auth/ABCD-EFGH/approve" && init?.method === "POST") {
        return Response.json(
          { error: { code: "key_limit_reached", message: "Active key limit reached" } },
          { status: 409 },
        );
      }
      if (url === "/api/device-auth/WXYZ-1234") {
        return Response.json(
          { error: { code: "expired", message: "Device login request expired" } },
          { status: 410 },
        );
      }
      return new Response(null, { status: 404 });
    });

    history.replaceState(null, "", "/auth/device?code=ABCD-EFGH");
    const first = render(<DashboardApp />);
    await screen.findByLabelText("Key Label");
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Active key limit reached/i);
    expect(screen.getByRole("link", { name: /Revoke an active key in API Keys/i })).toHaveAttribute(
      "href",
      "/keys",
    );
    first.unmount();

    history.replaceState(null, "", "/auth/device?code=WXYZ-1234");
    render(<DashboardApp />);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/unknown or expired.*sdr login/i),
    );
  });
});
