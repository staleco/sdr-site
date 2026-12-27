import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { recordSearchQuery, recordsQuery } from "../lib/dashboard-queries";
import {
  type RecordInventoryRow,
  RecordsInventory,
  type StatusFilter,
  summaryToRow,
} from "../records/RecordsInventory";

export const Route = createFileRoute("/records")({
  component: RecordsRoute,
});

function RecordsRoute() {
  const { session } = Route.useRouteContext();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const trimmedSearch = search.trim();
  const activeStatus = status === "all" ? undefined : status;
  const isSearchActive = trimmedSearch.length > 0;

  const list = useQuery({
    ...recordsQuery(session.sessionId, activeStatus),
    enabled: !isSearchActive,
  });
  const searched = useQuery({
    ...recordSearchQuery(session.sessionId, trimmedSearch, activeStatus),
    enabled: isSearchActive,
  });

  const rows: RecordInventoryRow[] | null = isSearchActive
    ? searched.data
      ? searched.data.matches.map((match) => ({
          sdrId: match.sdrId,
          number: match.number,
          slug: match.slug,
          title: match.title,
          status: match.status,
          catalogRefs: match.catalogRefs,
          revision: match.revision,
          updatedAt: match.updatedAt,
          matchedTerms: match.matchedTerms,
        }))
      : null
    : list.data
      ? list.data.records.map(summaryToRow)
      : null;

  const total = list.data?.total ?? rows?.length ?? 0;
  const loading = isSearchActive ? searched.isPending : list.isPending;

  return (
    <RecordsInventory
      rows={rows}
      total={total}
      loading={loading}
      status={status}
      search={search}
      isSearchActive={isSearchActive}
      onStatusChange={setStatus}
      onSearchChange={setSearch}
    />
  );
}
