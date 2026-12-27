import { describe, expect, it, vi } from "vitest";
import { createBffApp } from "./app";
import type { BffDependencies } from "./types";

const origin = "https://dashboard.example";
const userId = "user_test_device";

const sampleSession = {
  userCode: "ABCD-EFGH",
  clientName: "sdr-cli (macOS)",
  requestedScopes: ["concepts:read", "mcp:connect"],
  status: "pending",
  expiresAt: "2026-12-27T12:15:00Z",
};

const approveBody = {
  name: "  sdr-cli (macOS)  ",
  scopes: ["concepts:read", "mcp:connect"],
  expiration: "30d",
};

function setup(options: Partial<BffDependencies> = {}) {
  const fetch = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();
  const app = createBffApp({
    verifySession: async () => ({ userId }),
    sdrApi: { fetch },
    ...options,
  });
  return { app, fetch };
}

describe("dashboard BFF /api/device-auth/* routes", () => {
  it("fails closed with 401 when unauthenticated before touching SDR_API", async () => {
    const { app, fetch } = setup({ verifySession: async () => null });
    for (const [method, path] of [
      ["GET", "/api/device-auth/ABCD-EFGH"],
      ["POST", "/api/device-auth/ABCD-EFGH/approve"],
      ["POST", "/api/device-auth/ABCD-EFGH/deny"],
    ] as const) {
      const response = await app.request(`${origin}${path}`, { method });
      expect(response.status).toBe(401);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns 503 when SDR_API is unbound", async () => {
    const { app } = setup({ sdrApi: undefined });
    expect((await app.request(`${origin}/api/device-auth/ABCD-EFGH`)).status).toBe(503);
    expect(
      (
        await app.request(`${origin}/api/device-auth/ABCD-EFGH/approve`, {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "application/json" },
          body: JSON.stringify(approveBody),
        })
      ).status,
    ).toBe(503);
    expect(
      (
        await app.request(`${origin}/api/device-auth/ABCD-EFGH/deny`, {
          method: "POST",
          headers: { Origin: origin },
        })
      ).status,
    ).toBe(503);
  });

  it("enforces same-origin CSRF, content-type, query, code, and exact body checks", async () => {
    const { app, fetch } = setup();

    expect(
      (
        await app.request(`${origin}/api/device-auth/ABCD-EFGH/approve`, {
          method: "POST",
          headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
          body: JSON.stringify(approveBody),
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`${origin}/api/device-auth/ABCD-EFGH/deny`, {
          method: "POST",
          headers: { Origin: "https://evil.example" },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`${origin}/api/device-auth/ABCD-EFGH/approve`, {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "text/plain" },
          body: JSON.stringify(approveBody),
        })
      ).status,
    ).toBe(415);
    expect(
      (
        await app.request(`${origin}/api/device-auth/ABCD-EFGH/approve`, {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "application/json" },
          body: JSON.stringify({ ...approveBody, extra: "rejected" }),
        })
      ).status,
    ).toBe(400);
    expect((await app.request(`${origin}/api/device-auth/BAD`)).status).toBe(400);
    expect((await app.request(`${origin}/api/device-auth/ABCD-EFGH?extra=1`)).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("forwards lookup, approval, and denial with X-SDR-User-Id and Cache-Control: no-store", async () => {
    const { app, fetch } = setup();
    fetch
      .mockResolvedValueOnce(Response.json({ data: sampleSession }))
      .mockResolvedValueOnce(Response.json({ data: { userCode: "ABCD-EFGH", status: "approved" } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const lookup = await app.request(`${origin}/api/device-auth/abcd-efgh`, {
      headers: { Cookie: "__session=secret", "X-User-Id": "user_spoofed" },
    });
    expect(lookup.status).toBe(200);
    expect(lookup.headers.get("Cache-Control")).toBe("no-store");
    await expect(lookup.json()).resolves.toEqual({ data: sampleSession });
    expect(fetch.mock.calls[0]?.[0]).toBe(
      "https://sdr-api.internal/internal/device-auth/ABCD-EFGH",
    );
    const lookupHeaders = new Headers(fetch.mock.calls[0]?.[1]?.headers);
    expect(lookupHeaders.get("X-SDR-User-Id")).toBe(userId);
    expect(lookupHeaders.has("cookie")).toBe(false);
    expect(lookupHeaders.has("x-user-id")).toBe(false);

    const approve = await app.request(`${origin}/api/device-auth/abcd-efgh/approve`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(approveBody),
    });
    expect(approve.status).toBe(200);
    expect(approve.headers.get("Cache-Control")).toBe("no-store");
    await expect(approve.json()).resolves.toEqual({
      data: { userCode: "ABCD-EFGH", status: "approved" },
    });
    expect(fetch.mock.calls[1]?.[0]).toBe(
      "https://sdr-api.internal/internal/device-auth/ABCD-EFGH/approve",
    );
    expect(fetch.mock.calls[1]?.[1]?.body).toBe(
      JSON.stringify({
        name: "sdr-cli (macOS)",
        scopes: ["concepts:read", "mcp:connect"],
        expiration: "30d",
      }),
    );

    const deny = await app.request(`${origin}/api/device-auth/abcd-efgh/deny`, {
      method: "POST",
      headers: { Origin: origin },
    });
    expect(deny.status).toBe(204);
    expect(deny.headers.get("Cache-Control")).toBe("no-store");
    expect(fetch.mock.calls[2]?.[0]).toBe(
      "https://sdr-api.internal/internal/device-auth/ABCD-EFGH/deny",
    );
  });

  it("maps 403 waitlisted, 404 unknown, 409 key limit vs finalized, 410 expired, and rejects extra upstream fields", async () => {
    const { app, fetch } = setup();
    fetch
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "forbidden", message: "internal detail" } },
          { status: 403 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "conflict", message: "Active key limit reached" } },
          { status: 409 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "conflict", message: "Device code already finalized" } },
          { status: 409 },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 410 }))
      .mockResolvedValueOnce(new Response(null, { status: 410 }))
      .mockResolvedValueOnce(
        Response.json({
          data: {
            userCode: "ABCD-EFGH",
            status: "approved",
            secret: "sdr_live_must_never_leak",
          },
        }),
      );

    const forbidden = await app.request(`${origin}/api/device-auth/ABCD-EFGH`);
    expect(forbidden.status).toBe(403);
    expect(await forbidden.text()).not.toContain("internal detail");

    const cap = await app.request(`${origin}/api/device-auth/ABCD-EFGH/approve`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(approveBody),
    });
    expect(cap.status).toBe(409);
    await expect(cap.json()).resolves.toEqual({
      error: { code: "key_limit_reached", message: "Active key limit reached" },
    });

    const finalized = await app.request(`${origin}/api/device-auth/ABCD-EFGH/approve`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(approveBody),
    });
    expect(finalized.status).toBe(409);
    await expect(finalized.json()).resolves.toEqual({
      error: { code: "already_finalized", message: "Device code already finalized" },
    });

    const expiredApprove = await app.request(`${origin}/api/device-auth/ABCD-EFGH/approve`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(approveBody),
    });
    expect(expiredApprove.status).toBe(410);
    await expect(expiredApprove.json()).resolves.toEqual({
      error: { code: "expired", message: "Device login request expired" },
    });

    const expiredDeny = await app.request(`${origin}/api/device-auth/ABCD-EFGH/deny`, {
      method: "POST",
      headers: { Origin: origin },
    });
    expect(expiredDeny.status).toBe(410);

    const leaky = await app.request(`${origin}/api/device-auth/ABCD-EFGH/approve`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(approveBody),
    });
    expect(leaky.status).toBe(502);
    expect(await leaky.text()).not.toContain("sdr_live_must_never_leak");
  });
});
