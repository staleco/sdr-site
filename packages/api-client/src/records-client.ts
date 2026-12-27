import {
  isCreateSdrReviewRequest,
  isSdrRecordDetailResponse,
  isSdrRecordListResponse,
  isSdrRecordSearchResponse,
  isSdrRecordStatus,
  isSdrReviewSummary,
  isSdrRevisionDiffResponse,
  isValidSdrId,
} from "./records";
import type {
  CreateSdrReviewRequest,
  SdrRecordDetailResponse,
  SdrRecordListResponse,
  SdrRecordSearchResponse,
  SdrRecordStatus,
  SdrReviewSummary,
  SdrRevisionDiffResponse,
} from "./types";

type Requester = <T>(path: string, init?: RequestInit) => Promise<T>;
type ErrorCtor = new (status: number, code: string, message: string) => Error;

export interface ListRecordsParams {
  status?: SdrRecordStatus;
  limit?: number;
  offset?: number;
}

export interface SearchRecordsParams {
  q: string;
  status?: SdrRecordStatus;
  limit?: number;
}

export interface DiffRecordParams {
  from?: number;
  to?: number;
}

export function createRecordsClient(request: Requester, ApiError: ErrorCtor) {
  return {
    getRecords: async (
      params: ListRecordsParams = {},
      signal?: AbortSignal,
    ): Promise<SdrRecordListResponse> => {
      const query = new URLSearchParams();
      if (params.status) {
        if (!isSdrRecordStatus(params.status)) {
          throw new ApiError(400, "invalid_request", "Invalid SDR status filter");
        }
        query.set("status", params.status);
      }
      if (params.limit !== undefined) query.set("limit", String(params.limit));
      if (params.offset !== undefined) query.set("offset", String(params.offset));
      const qs = query.toString();
      const data = await request<unknown>(qs ? `/api/records?${qs}` : "/api/records", {
        cache: "no-store",
        redirect: "error",
        signal,
      });
      if (!isSdrRecordListResponse(data)) {
        throw new ApiError(502, "invalid_response", "Invalid records list response");
      }
      return data;
    },

    searchRecords: async (
      params: SearchRecordsParams,
      signal?: AbortSignal,
    ): Promise<SdrRecordSearchResponse> => {
      const q = params.q.trim();
      if (!q || q.length > 200) {
        throw new ApiError(400, "invalid_request", "Search query must be 1–200 characters");
      }
      const query = new URLSearchParams({ q });
      if (params.status) {
        if (!isSdrRecordStatus(params.status)) {
          throw new ApiError(400, "invalid_request", "Invalid SDR status filter");
        }
        query.set("status", params.status);
      }
      if (params.limit !== undefined) query.set("limit", String(params.limit));
      const data = await request<unknown>(`/api/records/search?${query.toString()}`, {
        cache: "no-store",
        redirect: "error",
        signal,
      });
      if (!isSdrRecordSearchResponse(data)) {
        throw new ApiError(502, "invalid_response", "Invalid records search response");
      }
      return data;
    },

    getRecord: async (sdrId: string, signal?: AbortSignal): Promise<SdrRecordDetailResponse> => {
      if (!isValidSdrId(sdrId)) {
        throw new ApiError(400, "invalid_request", "Invalid SDR identifier");
      }
      const data = await request<unknown>(`/api/records/${encodeURIComponent(sdrId)}`, {
        cache: "no-store",
        redirect: "error",
        signal,
      });
      if (!isSdrRecordDetailResponse(data)) {
        throw new ApiError(502, "invalid_response", "Invalid SDR record response");
      }
      return data;
    },

    getRecordDiff: async (
      sdrId: string,
      params: DiffRecordParams = {},
      signal?: AbortSignal,
    ): Promise<SdrRevisionDiffResponse> => {
      if (!isValidSdrId(sdrId)) {
        throw new ApiError(400, "invalid_request", "Invalid SDR identifier");
      }
      const query = new URLSearchParams();
      if (params.from !== undefined) query.set("from", String(params.from));
      if (params.to !== undefined) query.set("to", String(params.to));
      const qs = query.toString();
      const path = `/api/records/${encodeURIComponent(sdrId)}/diff${qs ? `?${qs}` : ""}`;
      const data = await request<unknown>(path, {
        cache: "no-store",
        redirect: "error",
        signal,
      });
      if (!isSdrRevisionDiffResponse(data)) {
        throw new ApiError(502, "invalid_response", "Invalid SDR revision diff response");
      }
      return data;
    },

    addRecordReview: async (
      sdrId: string,
      input: CreateSdrReviewRequest,
      signal?: AbortSignal,
    ): Promise<SdrReviewSummary> => {
      if (!isValidSdrId(sdrId)) {
        throw new ApiError(400, "invalid_request", "Invalid SDR identifier");
      }
      if (!isCreateSdrReviewRequest(input)) {
        throw new ApiError(400, "invalid_request", "Invalid review payload");
      }
      const body: CreateSdrReviewRequest = {
        body: input.body.trim(),
        ...(input.status ? { status: input.status } : {}),
        ...(input.authorLabel ? { authorLabel: input.authorLabel.trim() } : {}),
        ...(input.revision !== undefined ? { revision: input.revision } : {}),
      };
      const data = await request<unknown>(`/api/records/${encodeURIComponent(sdrId)}/reviews`, {
        method: "POST",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
      });
      if (!isSdrReviewSummary(data)) {
        throw new ApiError(502, "invalid_response", "Invalid review creation response");
      }
      return data;
    },

    deleteRecord: async (sdrId: string, signal?: AbortSignal): Promise<{ ok: true }> => {
      if (!isValidSdrId(sdrId)) {
        throw new ApiError(400, "invalid_request", "Invalid SDR identifier");
      }
      const data = await request<{ ok?: unknown }>(`/api/records/${encodeURIComponent(sdrId)}`, {
        method: "DELETE",
        mode: "same-origin",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "strict-origin",
        signal,
      });
      if (data?.ok !== true) {
        throw new ApiError(502, "invalid_response", "Unconfirmed record deletion");
      }
      return { ok: true };
    },
  };
}
