import {
  type AdminAccountEnroll,
  type AdminAccountSearch,
  type AdminAccountStatusChange,
  isAdminAccountEnroll,
  isAdminAccountPage,
  isAdminAccountSearch,
  isAdminAccountStatusChange,
  isAdminAccountSummary,
} from "./admin-accounts";
import {
  isAccountSessionResponse,
  isApiKeyInventoryResponse,
  isApproveDeviceAuthRequest,
  isApproveDeviceAuthResponse,
  isCreateApiKeyRequest,
  isCreateApiKeyResponse,
  isDashboardAnalyticsEvent,
  isDeviceAuthSessionResponse,
  isUsageTelemetryResponse,
  isUsageWindow,
  isValidKeyId,
  normalizeDeviceUserCode,
} from "./dashboard";
import { createRecordsClient } from "./records-client";
import type {
  AccountSessionResponse,
  AdminSessionResponse,
  ApiDataEnvelope,
  ApiErrorEnvelope,
  ApiKeyInventoryResponse,
  ApproveDeviceAuthRequest,
  ApproveDeviceAuthResponse,
  CreateApiKeyRequest,
  CreateApiKeyResponse,
  DashboardAnalyticsEvent,
  DeviceAuthSessionResponse,
  HealthResponse,
  UsageTelemetryResponse,
  UsageWindowParam,
} from "./types";
import {
  type ReviewCommand,
  type WaitlistChange,
  type WaitlistSearch,
  isWaitlistPage,
} from "./waitlist";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export interface ApiClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

function isErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false;
  }
  const error = (value as { error: unknown }).error;
  return (
    typeof error === "object" &&
    error !== null &&
    typeof (error as { code?: unknown }).code === "string" &&
    typeof (error as { message?: unknown }).message === "string"
  );
}

function createRequester(options: ApiClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? "").replace(/\/$/, "");
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;

  return async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetchImpl(`${baseUrl}${path}`, {
      ...init,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...init?.headers,
      },
    });

    const payload: unknown =
      response.status === 204 ? null : await response.json().catch(() => null);

    if (!response.ok) {
      if (isErrorEnvelope(payload)) {
        throw new ApiError(response.status, payload.error.code, payload.error.message);
      }
      throw new ApiError(
        response.status,
        "unexpected_error",
        `Request failed with status ${response.status}`,
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    if (!payload || typeof payload !== "object" || !("data" in payload)) {
      throw new ApiError(502, "invalid_response", "Invalid response envelope");
    }

    return (payload as ApiDataEnvelope<T>).data;
  };
}

export function createApiClient(options: ApiClientOptions = {}) {
  const request = createRequester(options);

  return {
    getHealth: () => request<HealthResponse>("/api/health"),
    getMe: async (signal?: AbortSignal): Promise<AccountSessionResponse> => {
      const data = await request<unknown>("/api/me", { cache: "no-store", signal });
      if (!isAccountSessionResponse(data)) {
        throw new ApiError(502, "invalid_response", "Invalid session response");
      }
      return data;
    },
    deleteAccount: async (signal?: AbortSignal): Promise<{ ok: true }> => {
      const data = await request<{ ok?: unknown }>("/api/me", {
        method: "DELETE",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        signal,
      });
      if (data?.ok !== true) {
        throw new ApiError(502, "invalid_response", "Unconfirmed workspace deletion");
      }
      return { ok: true };
    },
    getKeys: async (signal?: AbortSignal): Promise<ApiKeyInventoryResponse> => {
      const data = await request<unknown>("/api/keys", {
        cache: "no-store",
        redirect: "error",
        signal,
      });
      if (!isApiKeyInventoryResponse(data)) {
        throw new ApiError(502, "invalid_response", "Invalid key inventory response");
      }
      return data;
    },
    createKey: async (
      input: CreateApiKeyRequest,
      signal?: AbortSignal,
    ): Promise<CreateApiKeyResponse> => {
      if (!isCreateApiKeyRequest(input)) {
        throw new ApiError(400, "invalid_request", "Invalid key configuration");
      }
      const data = await request<unknown>("/api/keys", {
        method: "POST",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, name: input.name.trim() }),
        signal,
      });
      if (!isCreateApiKeyResponse(data)) {
        throw new ApiError(502, "invalid_response", "Invalid key creation response");
      }
      return data;
    },
    revokeKey: async (id: string, signal?: AbortSignal): Promise<{ ok: true }> => {
      if (!isValidKeyId(id)) {
        throw new ApiError(400, "invalid_request", "Invalid key identifier");
      }
      const data = await request<{ ok?: unknown }>(`/api/keys/${encodeURIComponent(id)}`, {
        method: "DELETE",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        signal,
      });
      if (data?.ok !== true) {
        throw new ApiError(502, "invalid_response", "Unconfirmed key revocation");
      }
      return { ok: true };
    },
    getUsage: async (
      window: UsageWindowParam = "30d",
      signal?: AbortSignal,
    ): Promise<UsageTelemetryResponse> => {
      if (!isUsageWindow(window)) {
        throw new ApiError(400, "invalid_request", "Invalid usage window");
      }
      const data = await request<unknown>(`/api/usage?window=${encodeURIComponent(window)}`, {
        cache: "no-store",
        redirect: "error",
        signal,
      });
      if (!isUsageTelemetryResponse(data)) {
        throw new ApiError(502, "invalid_response", "Invalid usage telemetry response");
      }
      return data;
    },
    sendAnalyticsEvent: async (
      event: DashboardAnalyticsEvent,
      signal?: AbortSignal,
    ): Promise<void> => {
      if (!isDashboardAnalyticsEvent(event)) {
        throw new ApiError(400, "invalid_request", "Invalid analytics event");
      }
      await request<void>("/api/analytics", {
        method: "POST",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
        signal,
      });
    },
    getDeviceAuthSession: async (
      userCode: string,
      signal?: AbortSignal,
    ): Promise<DeviceAuthSessionResponse> => {
      const normalized = normalizeDeviceUserCode(userCode);
      if (!normalized) {
        throw new ApiError(400, "invalid_request", "Enter a valid 8-character device code");
      }
      const data = await request<unknown>(`/api/device-auth/${encodeURIComponent(normalized)}`, {
        cache: "no-store",
        redirect: "error",
        signal,
      });
      if (!isDeviceAuthSessionResponse(data)) {
        throw new ApiError(502, "invalid_response", "Invalid device login session response");
      }
      return data;
    },
    approveDeviceAuth: async (
      userCode: string,
      input: ApproveDeviceAuthRequest,
      signal?: AbortSignal,
    ): Promise<ApproveDeviceAuthResponse> => {
      const normalized = normalizeDeviceUserCode(userCode);
      if (!normalized) {
        throw new ApiError(400, "invalid_request", "Enter a valid 8-character device code");
      }
      if (!isApproveDeviceAuthRequest(input)) {
        throw new ApiError(400, "invalid_request", "Invalid key configuration");
      }
      const data = await request<unknown>(
        `/api/device-auth/${encodeURIComponent(normalized)}/approve`,
        {
          method: "POST",
          mode: "same-origin",
          redirect: "error",
          cache: "no-store",
          referrerPolicy: "strict-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: input.name.trim(),
            scopes: input.scopes,
            expiration: input.expiration,
          }),
          signal,
        },
      );
      if (!isApproveDeviceAuthResponse(data)) {
        throw new ApiError(502, "invalid_response", "Invalid device approval response");
      }
      return data;
    },
    denyDeviceAuth: async (userCode: string, signal?: AbortSignal): Promise<void> => {
      const normalized = normalizeDeviceUserCode(userCode);
      if (!normalized) {
        throw new ApiError(400, "invalid_request", "Enter a valid 8-character device code");
      }
      await request<void>(`/api/device-auth/${encodeURIComponent(normalized)}/deny`, {
        method: "POST",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        signal,
      });
    },
    ...createRecordsClient(request, ApiError),
  };
}

export function createAdminApiClient(options: ApiClientOptions = {}) {
  const request = createRequester(options);
  function postJson<T>(path: string, body: object, signal?: AbortSignal) {
    return request<T>(path, {
      method: "POST",
      mode: "same-origin",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "strict-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
        : AbortSignal.timeout(8000),
    });
  }
  function postWaitlist<T>(action: ReviewCommand["action"], body: object, signal?: AbortSignal) {
    return postJson<T>(`/api/admin/waitlist/${action}`, body, signal);
  }

  return {
    getHealth: () => request<HealthResponse>("/api/health"),
    getAdminMe: (signal?: AbortSignal) =>
      request<AdminSessionResponse>("/api/admin/me", {
        cache: "no-store",
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
          : AbortSignal.timeout(8000),
      }),
    searchWaitlist: async (filter: WaitlistSearch, signal?: AbortSignal) => {
      const data = await postWaitlist<unknown>("search", filter, signal);
      if (!isWaitlistPage(data))
        throw new ApiError(502, "invalid_response", "Invalid waitlist page");
      return data;
    },
    changeWaitlist: async ({ action, ...body }: WaitlistChange) => {
      const data = await postWaitlist<{ ok: true }>(action, body);
      if (data?.ok !== true) throw new ApiError(502, "invalid_response", "Unconfirmed change");
      return data;
    },
    searchAccounts: async (filter: AdminAccountSearch, signal?: AbortSignal) => {
      if (!isAdminAccountSearch(filter)) {
        throw new ApiError(400, "invalid_request", "Invalid account search");
      }
      const data = await postJson<unknown>("/api/admin/accounts/search", filter, signal);
      if (!isAdminAccountPage(data)) {
        throw new ApiError(502, "invalid_response", "Invalid accounts page");
      }
      return data;
    },
    enrollAccount: async (input: AdminAccountEnroll, signal?: AbortSignal) => {
      if (!isAdminAccountEnroll(input)) {
        throw new ApiError(400, "invalid_request", "Invalid account enrollment request");
      }
      const data = await postJson<unknown>("/api/admin/accounts/enroll", input, signal);
      if (!isAdminAccountSummary(data)) {
        throw new ApiError(502, "invalid_response", "Unconfirmed account enrollment");
      }
      return data;
    },
    updateAccountStatus: async (change: AdminAccountStatusChange, signal?: AbortSignal) => {
      if (!isAdminAccountStatusChange(change)) {
        throw new ApiError(400, "invalid_request", "Invalid account status change");
      }
      const data = await postJson<unknown>("/api/admin/accounts/status", change, signal);
      if (!isAdminAccountSummary(data)) {
        throw new ApiError(502, "invalid_response", "Unconfirmed account status change");
      }
      return data;
    },
  };
}

export type SdrApiClient = ReturnType<typeof createApiClient>;
export type SdrAdminApiClient = ReturnType<typeof createAdminApiClient>;
