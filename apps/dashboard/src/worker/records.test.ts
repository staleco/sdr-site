import { describe, expect, it, vi } from "vitest";
import { createBffApp } from "./app";
import type { BffDependencies } from "./types";

const origin = "https://dashboard.example";
const userId = "user_test_records";

const summary = {
  sdrId: "sdr_0001_cache",
  number: "0001",
  slug: "cache-aside-sessions",
  title: "Cache-aside session store",
  status: "Implemented",
  decision: "Use Redis cache-aside with 5m TTL",
  catalogRefs: ["cache-aside"],
  revision: 2,
  lastReviewed: "2026-12-20",
  createdAt: "2026-12-18T00:00:00Z",
  updatedAt: "2026-12-20T10:00:00Z",
};

const upstreamDetail = {
  record: {
    ...summary,
    accountId: userId,
    brief: { title: summary.title },
    stackSummary: { language: "TypeScript" },
    markdown: "# Cache-aside session store\n\n## Decision\nUse Redis.",
  },
  revisions: [
    {
      sdrId: summary.sdrId,
      revision: 1,
      mode: "deterministic",
      status: "Proposed",
      markdown: "# Cache-aside session store\n\nDraft.",
      createdAt: "2026-12-18T00:00:00Z",
    },
    {
      sdrId: summary.sdrId,
      revision: 2,
      mode: "manual",
      status: "Implemented",
      markdown: "# Cache-aside session store\n\n## Decision\nUse Redis.",
      createdAt: "2026-12-20T10:00:00Z",
    },
  ],
  evidence: [
    {
      evidenceId: "ev_1",
      sdrId: summary.sdrId,
      revision: 2,
      sourceTool: "k6",
      recordedAt: "2026-12-20T09:00:00Z",
      environment: "prod-like",
      metrics: { p99Ms: 12 },
      resolvedMarkers: 1,
      createdAt: "2026-12-20T09:05:00Z",
    },
  ],
  reviews: [
    {
      reviewId: "rev_1",
      sdrId: summary.sdrId,
      revision: 2,
      authorLabel: "Alex",
      status: "approved",
      body: "Ship it.",
      createdAt: "2026-12-20T10:05:00Z",
    },
  ],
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

describe("dashboard BFF /api/records* routes", () => {
  it("fails closed with 401 when unauthenticated before touching SDR_API", async () => {
    const { app, fetch } = setup({ verifySession: async () => null });
    for (const [method, path] of [
      ["GET", "/api/records"],
      ["GET", "/api/records/search?q=cache"],
      ["GET", "/api/records/sdr_0001_cache"],
      ["GET", "/api/records/sdr_0001_cache/diff"],
      ["POST", "/api/records/sdr_0001_cache/reviews"],
      ["DELETE", "/api/records/sdr_0001_cache"],
    ] as const) {
      const response = await app.request(`${origin}${path}`, { method });
      expect(response.status).toBe(401);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("enforces same-origin CSRF, content-type, and strict input validation", async () => {
    const { app, fetch } = setup();

    expect((await app.request(`${origin}/api/records?unknown=1`)).status).toBe(400);
    expect((await app.request(`${origin}/api/records?status=Draft`)).status).toBe(400);
    expect((await app.request(`${origin}/api/records/search?q=`)).status).toBe(400);
    expect((await app.request(`${origin}/api/records/BAD_ID`)).status).toBe(400);
    expect((await app.request(`${origin}/api/records/sdr_0001_cache/diff?from=0`)).status).toBe(
      400,
    );
    expect(
      (
        await app.request(`${origin}/api/records/sdr_0001_cache/reviews`, {
          method: "POST",
          headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
          body: JSON.stringify({ body: "Note" }),
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`${origin}/api/records/sdr_0001_cache/reviews`, {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "text/plain" },
          body: "Note",
        })
      ).status,
    ).toBe(415);
    expect(
      (
        await app.request(`${origin}/api/records/sdr_0001_cache/reviews`, {
          method: "POST",
          headers: {
            Origin: origin,
            "Content-Type": "application/json",
            "Content-Encoding": "gzip",
          },
          body: "compressed",
        })
      ).status,
    ).toBe(415);
    expect(
      (
        await app.request(`${origin}/api/records/sdr_0001_cache/reviews`, {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "application/json" },
          body: JSON.stringify({ body: "Note", unexpected: true }),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await app.request(`${origin}/api/records/sdr_0001_cache/reviews`, {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "application/json" },
          body: JSON.stringify({ body: "x".repeat(9_000) }),
        })
      ).status,
    ).toBe(413);
    expect(
      (
        await app.request(`${origin}/api/records/sdr_0001_cache`, {
          method: "DELETE",
          headers: { Origin: "https://evil.example" },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`${origin}/api/records/sdr_0001_cache?force=1`, {
          method: "DELETE",
          headers: { Origin: origin },
        })
      ).status,
    ).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("forwards list, search, detail (stripping accountId), diff, review, and delete", async () => {
    const { app, fetch } = setup();
    const diffPayload = {
      sdrId: summary.sdrId,
      fromRevision: 1,
      toRevision: 2,
      frontmatter: [],
      sections: [],
      summary: {
        unchanged: true,
        frontmatterChanges: 0,
        addedSections: 0,
        removedSections: 0,
        modifiedSections: 0,
        unchangedSections: 1,
        addedLines: 0,
        removedLines: 0,
      },
    };
    fetch
      .mockResolvedValueOnce(Response.json({ data: { count: 1, total: 1, records: [summary] } }))
      .mockResolvedValueOnce(
        Response.json({
          data: {
            query: "cache",
            count: 1,
            matches: [
              {
                sdrId: summary.sdrId,
                number: summary.number,
                slug: summary.slug,
                title: summary.title,
                status: summary.status,
                decision: summary.decision,
                catalogRefs: summary.catalogRefs,
                revision: summary.revision,
                lastReviewed: summary.lastReviewed,
                updatedAt: summary.updatedAt,
                score: 1,
                matchedTerms: ["cache"],
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(Response.json({ data: upstreamDetail }))
      .mockResolvedValueOnce(Response.json({ data: diffPayload }))
      .mockResolvedValueOnce(Response.json({ data: upstreamDetail.reviews[0] }, { status: 201 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const listRes = await app.request(`${origin}/api/records?status=Implemented&limit=10`);
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get("Cache-Control")).toBe("no-store");
    expect(fetch.mock.calls[0]?.[0]).toBe(
      "https://sdr-api.internal/internal/sdrs?status=Implemented&limit=10",
    );
    expect(new Headers(fetch.mock.calls[0]?.[1]?.headers).get("X-SDR-User-Id")).toBe(userId);

    const searchRes = await app.request(`${origin}/api/records/search?q=cache`);
    expect(searchRes.status).toBe(200);
    expect(fetch.mock.calls[1]?.[0]).toBe("https://sdr-api.internal/internal/sdrs/search?q=cache");

    const detailRes = await app.request(`${origin}/api/records/${summary.sdrId}`);
    expect(detailRes.status).toBe(200);
    const detailJson = await detailRes.json();
    expect(detailJson.data.record.accountId).toBeUndefined();
    expect(detailJson.data.record.brief).toBeUndefined();
    expect(detailJson.data.record.markdown).toContain("Use Redis.");
    expect(detailJson.data.evidence[0].metrics).toBeUndefined();

    const diffRes = await app.request(`${origin}/api/records/${summary.sdrId}/diff?from=1&to=2`);
    expect(diffRes.status).toBe(200);
    expect(fetch.mock.calls[3]?.[0]).toBe(
      "https://sdr-api.internal/internal/sdrs/sdr_0001_cache/diff?from=1&to=2",
    );

    const reviewRes = await app.request(`${origin}/api/records/${summary.sdrId}/reviews`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ body: "  Ship it.  ", status: "approved", authorLabel: "Alex" }),
    });
    expect(reviewRes.status).toBe(201);

    const deleteRes = await app.request(`${origin}/api/records/${summary.sdrId}`, {
      method: "DELETE",
      headers: { Origin: origin },
    });
    expect(deleteRes.status).toBe(200);
    await expect(deleteRes.json()).resolves.toEqual({ data: { ok: true } });
  });

  it("maps the upstream review cap to 409", async () => {
    const { app, fetch } = setup();
    fetch.mockResolvedValueOnce(
      Response.json(
        { error: { code: "conflict", message: "Maximum reviews reached for this SDR" } },
        { status: 409 },
      ),
    );
    const response = await app.request(`${origin}/api/records/${summary.sdrId}/reviews`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ body: "One more review" }),
    });
    expect(response.status).toBe(409);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects malformed upstream payloads with 502 and unbound SDR_API with 503", async () => {
    const unbound = setup({ sdrApi: undefined });
    expect((await unbound.app.request(`${origin}/api/records`)).status).toBe(503);

    const { app, fetch } = setup();
    fetch.mockResolvedValueOnce(Response.json({ data: { bad: true } }));
    expect((await app.request(`${origin}/api/records/${summary.sdrId}`)).status).toBe(502);
  });
});
