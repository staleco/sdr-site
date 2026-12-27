import type { SdrRecordStatus, UsageWindowParam } from "@staleco/sdr-api-client";
import { queryOptions } from "@tanstack/react-query";
import type { Range } from "../usage/model";
import { apiClient } from "./api";
import { apiKeyKeys, recordKeys, usageKeys } from "./query-keys";

export function rangeToWindow(range: Range): UsageWindowParam {
  if (range === "24H") return "24h";
  if (range === "7D") return "7d";
  return "30d";
}

export function keysQuery(sessionId: string) {
  return queryOptions({
    queryKey: apiKeyKeys.list(sessionId),
    queryFn: ({ signal }) => apiClient.getKeys(signal),
    staleTime: 30_000,
    retry: false,
  });
}

export function usageQuery(sessionId: string, range: Range) {
  const window = rangeToWindow(range);
  return queryOptions({
    queryKey: usageKeys.summary(sessionId, window),
    queryFn: ({ signal }) => apiClient.getUsage(window, signal),
    staleTime: 30_000,
    retry: false,
  });
}

export function recordsQuery(sessionId: string, status?: SdrRecordStatus) {
  return queryOptions({
    queryKey: recordKeys.list(sessionId, status),
    queryFn: ({ signal }) => apiClient.getRecords({ status, limit: 100 }, signal),
    staleTime: 30_000,
    retry: false,
  });
}

export function recordSearchQuery(sessionId: string, q: string, status?: SdrRecordStatus) {
  return queryOptions({
    queryKey: recordKeys.search(sessionId, q, status),
    queryFn: ({ signal }) => apiClient.searchRecords({ q, status, limit: 50 }, signal),
    staleTime: 15_000,
    retry: false,
  });
}

export function recordDetailQuery(sessionId: string, sdrId: string) {
  return queryOptions({
    queryKey: recordKeys.detail(sessionId, sdrId),
    queryFn: ({ signal }) => apiClient.getRecord(sdrId, signal),
    staleTime: 15_000,
    retry: false,
  });
}

export function recordDiffQuery(sessionId: string, sdrId: string, from?: number, to?: number) {
  return queryOptions({
    queryKey: recordKeys.diff(sessionId, sdrId, from, to),
    queryFn: ({ signal }) => apiClient.getRecordDiff(sdrId, { from, to }, signal),
    staleTime: 30_000,
    retry: false,
  });
}
