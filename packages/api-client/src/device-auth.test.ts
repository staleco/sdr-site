import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "./client";
import {
  isApproveDeviceAuthRequest,
  isApproveDeviceAuthResponse,
  isDeviceAuthSessionResponse,
  normalizeDeviceUserCode,
} from "./dashboard";

const sampleSession = {
  userCode: "ABCD-EFGH",
  clientName: "sdr-cli (macOS)",
  requestedScopes: ["concepts:read", "mcp:connect"] as const,
  status: "pending" as const,
  expiresAt: "2026-12-27T12:15:00Z",
};

describe("device auth validators and client", () => {
  it("normalizes 8-character device codes and rejects malformed values", () => {
    expect(normalizeDeviceUserCode("abcd-efgh")).toBe("ABCD-EFGH");
    expect(normalizeDeviceUserCode(" abcd efgh ")).toBe("ABCD-EFGH");
    expect(normalizeDeviceUserCode("a1b2c3d4")).toBe("A1B2-C3D4");
    for (const invalid of ["", "ABC-DEFG", "ABCD-EFGHI", "ABCD_EFGH", "ABCD\nEFGH", null, 1234]) {
      expect(normalizeDeviceUserCode(invalid)).toBeUndefined();
    }
  });

  it("enforces exact key counts and fails closed on unexpected or secret fields", () => {
    expect(isDeviceAuthSessionResponse(sampleSession)).toBe(true);
    expect(
      isDeviceAuthSessionResponse({ ...sampleSession, secret: "sdr_live_should_never_pass" }),
    ).toBe(false);
    expect(isDeviceAuthSessionResponse({ ...sampleSession, status: "unknown" })).toBe(false);
    expect(isDeviceAuthSessionResponse({ ...sampleSession, requestedScopes: [] })).toBe(false);

    expect(
      isApproveDeviceAuthRequest({
        name: "Work laptop CLI",
        scopes: ["concepts:read", "sdr:read"],
        expiration: "30d",
      }),
    ).toBe(true);
    expect(
      isApproveDeviceAuthRequest({
        name: "Work laptop CLI",
        scopes: ["concepts:read"],
        expiration: "30d",
        extra: true,
      }),
    ).toBe(false);

    expect(isApproveDeviceAuthResponse({ userCode: "ABCD-EFGH", status: "approved" })).toBe(true);
    expect(
      isApproveDeviceAuthResponse({
        userCode: "ABCD-EFGH",
        status: "approved",
        secret: "sdr_live_forbidden",
      }),
    ).toBe(false);
    expect(isApproveDeviceAuthResponse({ userCode: "ABCD-EFGH", status: "denied" })).toBe(false);
  });

  it("sends normalized device auth lookup, approval, and denial requests", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: sampleSession }))
      .mockResolvedValueOnce(Response.json({ data: { userCode: "ABCD-EFGH", status: "approved" } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const client = createApiClient({ fetchImpl });

    await expect(client.getDeviceAuthSession("abcd efgh")).resolves.toEqual(sampleSession);
    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      "/api/device-auth/ABCD-EFGH",
      expect.objectContaining({ cache: "no-store", redirect: "error", credentials: "same-origin" }),
    );

    await expect(
      client.approveDeviceAuth("abcdefgh", {
        name: "  macbook-cli  ",
        scopes: ["concepts:read", "mcp:connect"],
        expiration: "90d",
      }),
    ).resolves.toEqual({ userCode: "ABCD-EFGH", status: "approved" });
    expect(fetchImpl).toHaveBeenNthCalledWith(
      2,
      "/api/device-auth/ABCD-EFGH/approve",
      expect.objectContaining({
        method: "POST",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        body: JSON.stringify({
          name: "macbook-cli",
          scopes: ["concepts:read", "mcp:connect"],
          expiration: "90d",
        }),
      }),
    );

    await expect(client.denyDeviceAuth("abcd-efgh")).resolves.toBeUndefined();
    expect(fetchImpl).toHaveBeenNthCalledWith(
      3,
      "/api/device-auth/ABCD-EFGH/deny",
      expect.objectContaining({
        method: "POST",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "strict-origin",
      }),
    );
  });

  it("rejects leaky approval payloads with 502 ApiError", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(
      Response.json({
        data: { userCode: "ABCD-EFGH", status: "approved", secret: "sdr_live_never_expose" },
      }),
    );
    const client = createApiClient({ fetchImpl });
    await expect(
      client.approveDeviceAuth("ABCD-EFGH", {
        name: "cli",
        scopes: ["concepts:read"],
        expiration: "30d",
      }),
    ).rejects.toMatchObject({ name: "ApiError", status: 502, code: "invalid_response" });
  });
});
