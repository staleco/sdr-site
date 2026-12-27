import { ApiError, type ApproveDeviceAuthRequest } from "@staleco/sdr-api-client";
import { normalizeDeviceUserCode } from "@staleco/sdr-api-client/dashboard";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { DeviceApproval, type DeviceApprovalOutcome } from "../device-auth/DeviceApproval";
import { apiClient } from "../lib/api";
import { accountKeys, apiKeyKeys, deviceAuthKeys, usageKeys } from "../lib/query-keys";
import { sessionQuery } from "../lib/session";

interface DeviceAuthSearch {
  code?: string;
}

export const Route = createFileRoute("/auth_/device")({
  validateSearch: (search: Record<string, unknown>): DeviceAuthSearch => {
    const raw = search.code;
    if (typeof raw !== "string") return {};
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 64) return {};
    return { code: trimmed };
  },
  component: DeviceAuthRoute,
});

function DeviceAuthRoute() {
  const { session } = Route.useRouteContext();
  const { code: rawCode } = Route.useSearch();
  const navigate = useNavigate({ from: "/auth/device" });
  const queryClient = useQueryClient();
  const normalizedCode = rawCode ? normalizeDeviceUserCode(rawCode) : undefined;

  const identity = useQuery(sessionQuery(session));
  const accountStatus = identity.data?.account?.status;

  const [outcome, setOutcome] = useState<DeviceApprovalOutcome>({ kind: "idle" });
  const [conflictReason, setConflictReason] = useState<"key_limit_reached" | undefined>();
  const [submitError, setSubmitError] = useState<string | undefined>();

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset transient submission feedback when switching codes
  useEffect(() => {
    setOutcome({ kind: "idle" });
    setConflictReason(undefined);
    setSubmitError(undefined);
  }, [normalizedCode]);

  const lookup = useQuery({
    queryKey: deviceAuthKeys.session(session.sessionId, normalizedCode ?? ""),
    queryFn: ({ signal }) => apiClient.getDeviceAuthSession(normalizedCode ?? "", signal),
    enabled: Boolean(normalizedCode) && outcome.kind === "idle",
    retry: false,
    staleTime: 0,
  });

  useEffect(() => {
    if (lookup.error instanceof ApiError && lookup.error.status === 403) {
      void queryClient.invalidateQueries({ queryKey: accountKeys.me(session.sessionId) });
    }
  }, [lookup.error, queryClient, session.sessionId]);

  const approveMutation = useMutation({
    mutationFn: (input: ApproveDeviceAuthRequest) =>
      apiClient.approveDeviceAuth(normalizedCode ?? "", input),
    onMutate: () => {
      setConflictReason(undefined);
      setSubmitError(undefined);
    },
    onSuccess: (result) => {
      setOutcome({ kind: "approved", userCode: result.userCode });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: apiKeyKeys.all() }),
        queryClient.invalidateQueries({ queryKey: usageKeys.all() }),
      ]);
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) {
        setSubmitError("Could not approve this request. Try again.");
        return;
      }
      if (error.status === 403) {
        void queryClient.invalidateQueries({ queryKey: accountKeys.me(session.sessionId) });
        setOutcome({ kind: "forbidden", accountStatus });
        return;
      }
      if (error.status === 404 || error.status === 410) {
        setOutcome({ kind: "expired" });
        return;
      }
      if (error.status === 409) {
        if (error.code === "key_limit_reached") {
          setConflictReason("key_limit_reached");
          return;
        }
        setOutcome({ kind: "finalized" });
        return;
      }
      setSubmitError("Could not approve this request. Try again.");
    },
  });

  const denyMutation = useMutation({
    mutationFn: () => apiClient.denyDeviceAuth(normalizedCode ?? ""),
    onMutate: () => {
      setConflictReason(undefined);
      setSubmitError(undefined);
    },
    onSuccess: () => {
      setOutcome({ kind: "denied" });
    },
    onError: (error) => {
      if (error instanceof ApiError && (error.status === 404 || error.status === 410)) {
        setOutcome({ kind: "expired" });
        return;
      }
      setSubmitError("Could not deny this request. Try again.");
    },
  });

  const lookupError =
    lookup.error instanceof ApiError
      ? { status: lookup.error.status, code: lookup.error.code }
      : lookup.error
        ? { status: 503, code: "unavailable" }
        : undefined;

  const pendingAction = approveMutation.isPending
    ? "approve"
    : denyMutation.isPending
      ? "deny"
      : null;

  return (
    <DeviceApproval
      code={normalizedCode}
      rawCode={rawCode}
      session={lookup.data ?? null}
      loading={lookup.isPending}
      lookupError={lookupError}
      outcome={outcome}
      pendingAction={pendingAction}
      conflictReason={conflictReason}
      submitError={submitError}
      accountStatus={accountStatus}
      onEnterCode={(nextCode) => {
        void navigate({ to: "/auth/device", search: { code: nextCode } });
      }}
      onResetCode={() => {
        setOutcome({ kind: "idle" });
        setConflictReason(undefined);
        setSubmitError(undefined);
        void navigate({ to: "/auth/device", search: {} });
      }}
      onRetryLookup={() => {
        void lookup.refetch();
      }}
      onApprove={(input) => {
        approveMutation.mutate(input);
      }}
      onDeny={() => {
        denyMutation.mutate();
      }}
    />
  );
}
