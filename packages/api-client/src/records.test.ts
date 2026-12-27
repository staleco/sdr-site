import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "./client";
import {
  isCreateSdrReviewRequest,
  isSdrRecordDetailResponse,
  isSdrRecordListResponse,
  isValidSdrId,
} from "./dashboard";

const summary = {
  sdrId: "sdr_0001_cache",
  number: "0001",
  slug: "cache-aside-sessions",
  title: "Cache-aside session store",
  status: "Implemented" as const,
  decision: "Use Redis cache-aside with 5m TTL",
  catalogRefs: ["cache-aside", "hash-table"],
  revision: 2,
  lastReviewed: "2026-12-20",
  createdAt: "2026-12-18T00:00:00Z",
  updatedAt: "2026-12-20T10:00:00Z",
};

const detailResponse = {
  record: {
    ...summary,
    markdown: "# Cache-aside session store\n\n## Decision\nUse Redis cache-aside.",
  },
  revisions: [
    {
      sdrId: summary.sdrId,
      revision: 1,
      mode: "deterministic" as const,
      status: "Proposed" as const,
      markdown: "# Cache-aside session store\n\nInitial draft.",
      createdAt: "2026-12-18T00:00:00Z",
    },
    {
      sdrId: summary.sdrId,
      revision: 2,
      mode: "manual" as const,
      status: "Implemented" as const,
      markdown: "# Cache-aside session store\n\n## Decision\nUse Redis cache-aside.",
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
      environment: "staging-us-east",
      resolvedMarkers: 2,
      createdAt: "2026-12-20T09:05:00Z",
    },
  ],
  reviews: [
    {
      reviewId: "rev_1",
      sdrId: summary.sdrId,
      revision: 2,
      authorLabel: "Alex",
      status: "approved" as const,
      body: "Latency budget verified.",
      createdAt: "2026-12-20T10:05:00Z",
    },
  ],
};

describe("SDR records validators and client", () => {
  it("validates SDR IDs, list/detail schemas, and review payloads strictly", () => {
    expect(isValidSdrId("sdr_0001_cache")).toBe(true);
    expect(isValidSdrId("AB")).toBe(false);
    expect(isValidSdrId("../escape")).toBe(false);

    expect(isSdrRecordListResponse({ count: 1, total: 1, records: [summary] })).toBe(true);
    expect(
      isSdrRecordListResponse({
        count: 1,
        total: 1,
        records: [{ ...summary, accountId: "user_leak" }],
      }),
    ).toBe(false);

    expect(isSdrRecordDetailResponse(detailResponse)).toBe(true);
    expect(
      isSdrRecordDetailResponse({
        ...detailResponse,
        record: { ...detailResponse.record, accountId: "user_leak" },
      }),
    ).toBe(false);

    expect(isCreateSdrReviewRequest({ body: "Looks good", status: "approved", revision: 2 })).toBe(
      true,
    );
    expect(isCreateSdrReviewRequest({ body: "   " })).toBe(false);
    expect(isCreateSdrReviewRequest({ body: "Ok", extra: true })).toBe(false);
  });

  it("calls list, search, detail, diff, review, and delete endpoints", async () => {
    const diffPayload = {
      sdrId: summary.sdrId,
      fromRevision: 1,
      toRevision: 2,
      frontmatter: [{ field: "status", before: "Proposed", after: "Implemented" }],
      sections: [
        {
          heading: "Decision",
          status: "added",
          addedLines: 1,
          removedLines: 0,
          hunks: [
            {
              oldStart: 0,
              oldCount: 0,
              newStart: 1,
              newCount: 1,
              lines: [{ kind: "add", newLine: 1, text: "Use Redis cache-aside." }],
            },
          ],
        },
      ],
      summary: {
        unchanged: false,
        frontmatterChanges: 1,
        addedSections: 1,
        removedSections: 0,
        modifiedSections: 0,
        unchangedSections: 0,
        addedLines: 1,
        removedLines: 0,
      },
    };
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: { count: 1, total: 1, records: [summary] } }))
      .mockResolvedValueOnce(
        Response.json({
          data: {
            query: "redis",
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
                score: 0.9,
                matchedTerms: ["redis"],
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(Response.json({ data: detailResponse }))
      .mockResolvedValueOnce(Response.json({ data: diffPayload }))
      .mockResolvedValueOnce(Response.json({ data: detailResponse.reviews[0] }, { status: 201 }))
      .mockResolvedValueOnce(Response.json({ data: { ok: true } }));

    const client = createApiClient({ fetchImpl });

    await expect(client.getRecords({ status: "Implemented", limit: 25 })).resolves.toEqual({
      count: 1,
      total: 1,
      records: [summary],
    });
    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      "/api/records?status=Implemented&limit=25",
      expect.objectContaining({ cache: "no-store", redirect: "error" }),
    );

    const searchRes = await client.searchRecords({ q: "redis" });
    expect(searchRes.matches).toHaveLength(1);
    expect(fetchImpl).toHaveBeenNthCalledWith(2, "/api/records/search?q=redis", expect.anything());

    await expect(client.getRecord(summary.sdrId)).resolves.toEqual(detailResponse);
    await expect(client.getRecordDiff(summary.sdrId, { from: 1, to: 2 })).resolves.toEqual(
      diffPayload,
    );
    await expect(
      client.addRecordReview(summary.sdrId, {
        body: "  Latency budget verified.  ",
        status: "approved",
        authorLabel: "Alex",
        revision: 2,
      }),
    ).resolves.toEqual(detailResponse.reviews[0]);
    await expect(client.deleteRecord(summary.sdrId)).resolves.toEqual({ ok: true });
  });
});
