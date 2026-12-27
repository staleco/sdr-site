import type { DeviceAuthSessionResponse } from "@staleco/sdr-api-client";
import {
  isApproveDeviceAuthRequest,
  isApproveDeviceAuthResponse,
  isDeviceAuthSessionResponse,
  normalizeDeviceUserCode,
} from "@staleco/sdr-api-client/dashboard";
import { NO_STORE, createDeadline, jsonError, readJsonBody } from "./http";
import {
  MAX_REQUEST_BYTES,
  UPSTREAM_TIMEOUT_MS,
  type UpstreamErrorHint,
  fetchUpstream,
  isOkResponse,
  unavailable,
} from "./sdr-api";
import type { ServiceFetcher } from "./types";

const KEY_LIMIT_CODES = new Set([
  "key_limit_reached",
  "active_key_limit_reached",
  "limit_reached",
  "max_keys_reached",
]);

function mapApproveStatus(status: number, hint?: UpstreamErrorHint): Response | undefined {
  if (status === 410) {
    return jsonError(410, "expired", "Device login request expired");
  }
  if (status !== 409) return undefined;
  const code = hint?.code?.trim().toLowerCase();
  const isKeyLimit =
    (code !== undefined && KEY_LIMIT_CODES.has(code)) ||
    (hint?.message !== undefined && /active key limit/i.test(hint.message));
  if (isKeyLimit) {
    return jsonError(409, "key_limit_reached", "Active key limit reached");
  }
  return jsonError(409, "already_finalized", "Device code already finalized");
}

function mapDenyStatus(status: number): Response | undefined {
  if (status === 410) {
    return jsonError(410, "expired", "Device login request expired");
  }
  return undefined;
}

export async function handleGetDeviceAuth(
  request: Request,
  rawCode: string,
  userId: string,
  sdrApi?: ServiceFetcher,
) {
  if (new URL(request.url).search) {
    return jsonError(400, "invalid_request", "Unexpected query");
  }
  const userCode = normalizeDeviceUserCode(rawCode);
  if (!userCode) {
    return jsonError(400, "invalid_request", "Invalid device code");
  }
  if (!sdrApi) return unavailable();

  const result = await fetchUpstream(sdrApi, request, userId, {
    method: "GET",
    path: `/internal/device-auth/${encodeURIComponent(userCode)}`,
    validate: (data): data is DeviceAuthSessionResponse =>
      isDeviceAuthSessionResponse(data) && data.userCode === userCode,
  });
  return result.ok
    ? Response.json({ data: result.data }, { status: 200, headers: NO_STORE })
    : result.response;
}

export async function handleApproveDeviceAuth(
  request: Request,
  rawCode: string,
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
  if (url.search) {
    return jsonError(400, "invalid_request", "Unexpected query");
  }
  const userCode = normalizeDeviceUserCode(rawCode);
  if (!userCode) {
    return jsonError(400, "invalid_request", "Invalid device code");
  }
  if (!sdrApi) return unavailable();

  const deadline = createDeadline(request.signal, UPSTREAM_TIMEOUT_MS);
  let body: Awaited<ReturnType<typeof readJsonBody>>;
  try {
    if (deadline.signal.aborted) return unavailable();
    body = await readJsonBody(request, MAX_REQUEST_BYTES, deadline.signal);
    if (deadline.signal.aborted) return unavailable();
  } finally {
    deadline.cleanup();
  }
  if (body.status === 413) return jsonError(413, "too_large", "Request too large");
  if (body.status === 400 || !isApproveDeviceAuthRequest(body.value)) {
    return jsonError(400, "invalid_request", "Invalid key configuration");
  }

  const result = await fetchUpstream(sdrApi, request, userId, {
    method: "POST",
    path: `/internal/device-auth/${encodeURIComponent(userCode)}/approve`,
    body: JSON.stringify({
      name: body.value.name.trim(),
      scopes: body.value.scopes,
      expiration: body.value.expiration,
    }),
    validate: (data): data is { userCode: string; status: "approved" } =>
      isApproveDeviceAuthResponse(data) && data.userCode === userCode,
    mapStatus: mapApproveStatus,
  });
  return result.ok
    ? Response.json({ data: result.data }, { status: 200, headers: NO_STORE })
    : result.response;
}

export async function handleDenyDeviceAuth(
  request: Request,
  rawCode: string,
  userId: string,
  sdrApi?: ServiceFetcher,
) {
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) {
    return jsonError(403, "forbidden", "Same origin required");
  }
  if (url.search) {
    return jsonError(400, "invalid_request", "Unexpected query");
  }
  const userCode = normalizeDeviceUserCode(rawCode);
  if (!userCode) {
    return jsonError(400, "invalid_request", "Invalid device code");
  }
  if (!sdrApi) return unavailable();

  const result = await fetchUpstream(sdrApi, request, userId, {
    method: "POST",
    path: `/internal/device-auth/${encodeURIComponent(userCode)}/deny`,
    allowNoContent: true,
    validate: isOkResponse,
    mapStatus: mapDenyStatus,
  });
  return result.ok ? new Response(null, { status: 204, headers: NO_STORE }) : result.response;
}
