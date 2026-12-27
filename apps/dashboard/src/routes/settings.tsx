import { useUser } from "@clerk/clerk-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { apiClient } from "../lib/api";
import { toWorkspace } from "../lib/dashboard-adapters";
import { accountKeys, apiKeyKeys, usageKeys } from "../lib/query-keys";
import { sessionQuery } from "../lib/session";
import { Settings } from "../settings/Settings";

export const Route = createFileRoute("/settings")({ component: SettingsRoute });

function SettingsRoute() {
  const { session, workspace } = Route.useRouteContext();
  const { user } = useUser();
  const queryClient = useQueryClient();
  const identity = useQuery(sessionQuery(session));
  const resolvedWorkspace = toWorkspace(identity.data?.account) ?? workspace;
  if (!user || user.id !== session.userId) return null;

  const deleteAccount = async () => {
    await apiClient.deleteAccount();
    queryClient.removeQueries({ queryKey: apiKeyKeys.all() });
    queryClient.removeQueries({ queryKey: usageKeys.all() });
    await queryClient.invalidateQueries({ queryKey: accountKeys.me(session.sessionId) });
  };

  return (
    <Settings
      user={user}
      sessionId={session.sessionId}
      workspace={resolvedWorkspace?.status === "active" ? resolvedWorkspace : undefined}
      onDeleteAccount={resolvedWorkspace?.status === "active" ? deleteAccount : undefined}
    />
  );
}
