import type {
  SdrEvidenceSummary,
  SdrRecordDetail,
  SdrRecordDetailResponse,
  SdrRecordListResponse,
  SdrRecordSearchResponse,
  SdrReviewSummary,
  SdrRevisionDiffResponse,
} from "@staleco/sdr-api-client";
import {
  isCreateSdrReviewRequest,
  isSdrRecordDetailResponse,
  isSdrRecordListResponse,
  isSdrRecordSearchResponse,
  isSdrRecordStatus,
  isSdrReviewSummary,
  isSdrRevisionDiffResponse,
  isValidSdrId,
} from "@staleco/sdr-api-client/dashboard";
import { NO_STORE, createDeadline, jsonError, readJsonBody } from "./http";
import { UPSTREAM_TIMEOUT_MS, fetchUpstream, isOkResponse, unavailable } from "./sdr-api";
import type { ServiceFetcher } from "./types";

const MAX_REVIEW_REQUEST_BYTES = 8_192;
const LIST_QUERY_KEYS = new Set(["status", "limit", "offset"]);
const SEARCH_QUERY_KEYS = new Set(["q", "status", "limit"]);
const DIFF_QUERY_KEYS = new Set(["from", "to"]);

function hasUnexpectedQueryKeys(params: URLSearchParams, allowed: ReadonlySet<string>): boolean {
  for (const key of params.keys()) {
    if (!allowed.has(key)) return true;
  }
  return false;
}

function parseIntParam(raw: string | null, min: number, max: number): number | null | undefined {
  if (raw === null || raw === "") return undefined;
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) return null;
  return value;
}

function projectRecordDetail(raw: unknown): SdrRecordDetail | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const projected: Record<string, unknown> = {
    sdrId: r.sdrId,
    number: r.number,
    slug: r.slug,
    title: r.title,
    status: r.status,
    catalogRefs: r.catalogRefs,
    revision: r.revision,
    lastReviewed: r.lastReviewed,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    markdown: r.markdown,
  };
  if (r.decision !== undefined) projected.decision = r.decision;
  if (r.supersedes !== undefined) projected.supersedes = r.supersedes;
  return projected as unknown as SdrRecordDetail;
}

function projectEvidence(raw: unknown): SdrEvidenceSummary | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const e = raw as Record<string, unknown>;
  return {
    evidenceId: e.evidenceId,
    sdrId: e.sdrId,
    revision: e.revision,
    sourceTool: e.sourceTool,
    recordedAt: e.recordedAt,
    environment: e.environment,
    resolvedMarkers: e.resolvedMarkers,
    createdAt: e.createdAt,
  } as SdrEvidenceSummary;
}

function sanitizeDetailPayload(
  raw: unknown,
  expectedSdrId: string,
): SdrRecordDetailResponse | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (Object.keys(obj).length !== 4 || !Array.isArray(obj.evidence)) return null;
  const record = projectRecordDetail(obj.record);
  const evidence = obj.evidence.map(projectEvidence);
  if (!record || evidence.some((item) => item === undefined)) return null;
  const candidate = {
    record,
    revisions: obj.revisions,
    evidence,
    reviews: obj.reviews,
  };
  if (!isSdrRecordDetailResponse(candidate) || candidate.record.sdrId !== expectedSdrId) {
    return null;
  }
  return candidate;
}

export async function handleListRecords(request: Request, userId: string, sdrApi?: ServiceFetcher) {
  const params = new URL(request.url).searchParams;
  if (hasUnexpectedQueryKeys(params, LIST_QUERY_KEYS)) {
    return jsonError(400, "invalid_request", "Unexpected query");
  }
  const status = params.get("status");
  if (status !== null && status !== "" && !isSdrRecordStatus(status)) {
    return jsonError(400, "invalid_request", "Invalid SDR status filter");
  }
  const limit = parseIntParam(params.get("limit"), 1, 100);
  const offset = parseIntParam(params.get("offset"), 0, 10_000);
  if (limit === null || offset === null) {
    return jsonError(400, "invalid_request", "Invalid pagination parameters");
  }
  if (!sdrApi) return unavailable();

  const forwarded = new URLSearchParams();
  if (status) forwarded.set("status", status);
  if (limit !== undefined) forwarded.set("limit", String(limit));
  if (offset !== undefined) forwarded.set("offset", String(offset));
  const qs = forwarded.toString();

  const result = await fetchUpstream<SdrRecordListResponse>(sdrApi, request, userId, {
    method: "GET",
    path: qs ? `/internal/sdrs?${qs}` : "/internal/sdrs",
    validate: isSdrRecordListResponse,
  });
  return result.ok
    ? Response.json({ data: result.data }, { status: 200, headers: NO_STORE })
    : result.response;
}

export async function handleSearchRecords(
  request: Request,
  userId: string,
  sdrApi?: ServiceFetcher,
) {
  const params = new URL(request.url).searchParams;
  if (hasUnexpectedQueryKeys(params, SEARCH_QUERY_KEYS)) {
    return jsonError(400, "invalid_request", "Unexpected query");
  }
  const q = (params.get("q") ?? "").trim();
  if (!q || q.length > 200 || /[\r\n\0]/.test(q)) {
    return jsonError(400, "invalid_request", "Query parameter q must be 1–200 characters");
  }
  const status = params.get("status");
  if (status !== null && status !== "" && !isSdrRecordStatus(status)) {
    return jsonError(400, "invalid_request", "Invalid SDR status filter");
  }
  const limit = parseIntParam(params.get("limit"), 1, 50);
  if (limit === null) return jsonError(400, "invalid_request", "Invalid limit parameter");
  if (!sdrApi) return unavailable();

  const forwarded = new URLSearchParams({ q });
  if (status) forwarded.set("status", status);
  if (limit !== undefined) forwarded.set("limit", String(limit));

  const result = await fetchUpstream<SdrRecordSearchResponse>(sdrApi, request, userId, {
    method: "GET",
    path: `/internal/sdrs/search?${forwarded.toString()}`,
    validate: isSdrRecordSearchResponse,
  });
  return result.ok
    ? Response.json({ data: result.data }, { status: 200, headers: NO_STORE })
    : result.response;
}

export async function handleGetRecord(
  request: Request,
  sdrId: string,
  userId: string,
  sdrApi?: ServiceFetcher,
) {
  if (new URL(request.url).search) return jsonError(400, "invalid_request", "Unexpected query");
  if (!isValidSdrId(sdrId)) return jsonError(400, "invalid_request", "Invalid SDR identifier");
  if (!sdrApi) return unavailable();

  let sanitized: SdrRecordDetailResponse | null = null;
  const result = await fetchUpstream<unknown>(sdrApi, request, userId, {
    method: "GET",
    path: `/internal/sdrs/${encodeURIComponent(sdrId)}`,
    validate: (data): data is unknown => {
      sanitized = sanitizeDetailPayload(data, sdrId);
      return sanitized !== null;
    },
  });
  if (!result.ok) return result.response;
  if (!sanitized) return jsonError(502, "invalid_response", "Invalid backend response");
  return Response.json({ data: sanitized }, { status: 200, headers: NO_STORE });
}

export async function handleGetRecordDiff(
  request: Request,
  sdrId: string,
  userId: string,
  sdrApi?: ServiceFetcher,
) {
  const params = new URL(request.url).searchParams;
  if (hasUnexpectedQueryKeys(params, DIFF_QUERY_KEYS)) {
    return jsonError(400, "invalid_request", "Unexpected query");
  }
  if (!isValidSdrId(sdrId)) return jsonError(400, "invalid_request", "Invalid SDR identifier");
  const fromRev = parseIntParam(params.get("from"), 1, 10_000);
  const toRev = parseIntParam(params.get("to"), 1, 10_000);
  if (fromRev === null || toRev === null) {
    return jsonError(400, "invalid_request", "Invalid revision numbers");
  }
  if (!sdrApi) return unavailable();

  const forwarded = new URLSearchParams();
  if (fromRev !== undefined) forwarded.set("from", String(fromRev));
  if (toRev !== undefined) forwarded.set("to", String(toRev));
  const qs = forwarded.toString();

  const result = await fetchUpstream<SdrRevisionDiffResponse>(sdrApi, request, userId, {
    method: "GET",
    path: `/internal/sdrs/${encodeURIComponent(sdrId)}/diff${qs ? `?${qs}` : ""}`,
    validate: (data): data is SdrRevisionDiffResponse =>
      isSdrRevisionDiffResponse(data) && data.sdrId === sdrId,
  });
  return result.ok
    ? Response.json({ data: result.data }, { status: 200, headers: NO_STORE })
    : result.response;
}

export async function handleAddRecordReview(
  request: Request,
  sdrId: string,
  userId: string,
  sdrApi?: ServiceFetcher,
) {
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) {
    return jsonError(403, "forbidden", "Same origin required");
  }
  const type = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json" || request.headers.has("Content-Encoding")) {
    return jsonError(415, "unsupported_type", "Expected uncompressed JSON");
  }
  if (url.search) return jsonError(400, "invalid_request", "Unexpected query");
  if (!isValidSdrId(sdrId)) return jsonError(400, "invalid_request", "Invalid SDR identifier");
  if (!sdrApi) return unavailable();

  const deadline = createDeadline(request.signal, UPSTREAM_TIMEOUT_MS);
  let body: Awaited<ReturnType<typeof readJsonBody>>;
  try {
    if (deadline.signal.aborted) return unavailable();
    body = await readJsonBody(request, MAX_REVIEW_REQUEST_BYTES, deadline.signal);
    if (deadline.signal.aborted) return unavailable();
  } finally {
    deadline.cleanup();
  }
  if (body.status === 413) return jsonError(413, "too_large", "Request too large");
  if (body.status === 400 || !isCreateSdrReviewRequest(body.value)) {
    return jsonError(400, "invalid_request", "Invalid review payload");
  }

  const forwardedBody = {
    body: body.value.body.trim(),
    ...(body.value.status ? { status: body.value.status } : {}),
    ...(body.value.authorLabel ? { authorLabel: body.value.authorLabel.trim() } : {}),
    ...(body.value.revision !== undefined ? { revision: body.value.revision } : {}),
  };

  const result = await fetchUpstream<SdrReviewSummary>(sdrApi, request, userId, {
    method: "POST",
    path: `/internal/sdrs/${encodeURIComponent(sdrId)}/reviews`,
    body: JSON.stringify(forwardedBody),
    validate: (data): data is SdrReviewSummary => isSdrReviewSummary(data) && data.sdrId === sdrId,
  });
  return result.ok
    ? Response.json({ data: result.data }, { status: 201, headers: NO_STORE })
    : result.response;
}

export async function handleDeleteRecord(
  request: Request,
  sdrId: string,
  userId: string,
  sdrApi?: ServiceFetcher,
) {
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) {
    return jsonError(403, "forbidden", "Same origin required");
  }
  if (url.search || !isValidSdrId(sdrId)) {
    return jsonError(400, "invalid_request", "Invalid SDR identifier");
  }
  if (!sdrApi) return unavailable();

  const result = await fetchUpstream(sdrApi, request, userId, {
    method: "DELETE",
    path: `/internal/sdrs/${encodeURIComponent(sdrId)}`,
    validate: isOkResponse,
  });
  return result.ok
    ? Response.json({ data: { ok: true } }, { status: 200, headers: NO_STORE })
    : result.response;
}
