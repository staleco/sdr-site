import { describe, expect, it } from "vitest";
import { createAdminBffApp, parseAdminEmails } from "./app";

describe("admin BFF app", () => {
  it("serves liveness health status on GET /api/health", async () => {
    const app = createAdminBffApp({
      verifySession: async () => null,
    });

    const response = await app.request("/api/health");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: { status: "ok", service: "sdr-admin-bff" },
    });
  });

  it("fails closed with 401 on GET /api/admin/me when session is missing or invalid", async () => {
    const app = createAdminBffApp({
      verifySession: async () => null,
    });

    const response = await app.request("/api/admin/me");

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: { code: "unauthorized", message: "Authentication required" },
    });
  });

  it("fails closed with 403 on GET /api/admin/me for authenticated non-admin users", async () => {
    const app = createAdminBffApp({
      verifySession: async () => ({ userId: "user_regular_123", isAdmin: false }),
    });

    const response = await app.request("/api/admin/me");

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: { code: "forbidden", message: "Admin access required" },
    });
  });

  it("returns verified admin identity on GET /api/admin/me for authorized admins", async () => {
    const app = createAdminBffApp({
      verifySession: async () => ({ userId: "user_admin_123", isAdmin: true }),
    });

    const response = await app.request("/api/admin/me");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: { userId: "user_admin_123", role: "admin" },
    });
  });

  it("returns 404 JSON envelope for unknown /api/* routes", async () => {
    const app = createAdminBffApp({
      verifySession: async () => ({ userId: "user_admin_123", isAdmin: true }),
    });

    const response = await app.request("/api/admin/unknown");

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: { code: "not_found", message: "API route not found" },
    });
  });

  it("parses comma-separated @staleco.com ADMIN_EMAILS cleanly and fails closed on invalid or external entries", () => {
    expect(parseAdminEmails(undefined).size).toBe(0);
    expect(parseAdminEmails(" , ").size).toBe(0);
    const emails = parseAdminEmails(
      " Admin.One@StaleCo.com, second+ops@staleco.com, outsider@gmail.com, fake@sub.staleco.com, spoof@staleco.com.evil.test, not-an-email ",
    );
    expect(emails.size).toBe(2);
    expect(emails.has("admin.one@staleco.com")).toBe(true);
    expect(emails.has("second+ops@staleco.com")).toBe(true);
    expect(emails.has("outsider@gmail.com")).toBe(false);
    expect(emails.has("fake@sub.staleco.com")).toBe(false);
    expect(emails.has("spoof@staleco.com.evil.test")).toBe(false);
  });

  it("attaches API security headers on health, denied, and authorized responses", async () => {
    const app = createAdminBffApp({
      verifySession: async () => ({ userId: "user_admin_123", isAdmin: false }),
    });
    for (const path of ["/api/health", "/api/admin/me", "/api/admin/unknown"]) {
      const response = await app.request(path);
      expect(response.headers.get("Content-Security-Policy")).toBe(
        "default-src 'none'; frame-ancestors 'none'",
      );
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.get("X-Frame-Options")).toBe("DENY");
      expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
      expect(response.headers.get("Permissions-Policy")).toContain("camera=()");
    }
  });
});
