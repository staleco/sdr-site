import { useUser } from "@clerk/clerk-react";
import { ApiError, type CreateSdrReviewRequest } from "@staleco/sdr-api-client";
import { InlineAlert } from "@staleco/sdr-components";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { apiClient } from "../lib/api";
import { recordDetailQuery, recordDiffQuery } from "../lib/dashboard-queries";
import { recordKeys } from "../lib/query-keys";
import { type DetailTab, RecordDetail } from "../records/RecordDetail";
import styles from "../records/RecordDetail.module.css";

export const Route = createFileRoute("/records_/$sdrId")({
  component: RecordDetailRoute,
});

function RecordDetailRoute() {
  const { session } = Route.useRouteContext();
  const { sdrId } = Route.useParams();
  const { user } = useUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<DetailTab>("document");
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const [reviewError, setReviewError] = useState<string | undefined>();
  const [deleteError, setDeleteError] = useState<string | undefined>();

  const detail = useQuery(recordDetailQuery(session.sessionId, sdrId));
  const latestRevision = detail.data?.record.revision ?? 1;
  const fromRevision = range?.from ?? Math.max(1, latestRevision - 1);
  const toRevision = range?.to ?? latestRevision;

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset diff selection and errors when navigating between records
  useEffect(() => {
    setRange(null);
    setReviewError(undefined);
    setDeleteError(undefined);
  }, [sdrId]);

  const diff = useQuery({
    ...recordDiffQuery(session.sessionId, sdrId, fromRevision, toRevision),
    enabled:
      activeTab === "revisions" &&
      Boolean(detail.data) &&
      (detail.data?.revisions.length ?? 0) >= 2,
  });

  const addReview = useMutation({
    mutationFn: (input: CreateSdrReviewRequest) => apiClient.addRecordReview(sdrId, input),
    onMutate: () => setReviewError(undefined),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: recordKeys.detail(session.sessionId, sdrId),
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        setReviewError("Maximum review notes reached for this record.");
      } else {
        setReviewError("Could not post review note. Try again.");
      }
    },
  });

  const deleteRecord = useMutation({
    mutationFn: () => apiClient.deleteRecord(sdrId),
    onMutate: () => setDeleteError(undefined),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: recordKeys.all() });
      void navigate({ to: "/records", replace: true });
    },
    onError: () => {
      setDeleteError("Could not delete this record. Try again.");
    },
  });

  if (detail.isPending) {
    return (
      <div className={styles.page}>
        <PageHeader compact title="Record" description="Loading stored System Design Record…" />
      </div>
    );
  }

  if (detail.isError || !detail.data) {
    const notFound = detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <div className={styles.page}>
        <PageHeader
          compact
          title={notFound ? "Record not found" : "Record unavailable"}
          description={
            notFound
              ? "The requested System Design Record does not exist in this workspace."
              : "Could not reach hosted SDR workspace storage."
          }
          actions={
            <Link className={styles.back} to="/records">
              ← Records
            </Link>
          }
        />
        <div className={styles.content}>
          <InlineAlert tone={notFound ? "info" : "error"}>
            {notFound
              ? "This System Design Record was not found in your workspace."
              : "Could not load this System Design Record right now."}
          </InlineAlert>
        </div>
      </div>
    );
  }

  const authorLabel = user?.fullName || user?.username || undefined;

  return (
    <RecordDetail
      data={detail.data}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      fromRevision={fromRevision}
      toRevision={toRevision}
      diff={diff.data ?? null}
      diffLoading={diff.isPending}
      diffError={diff.isError}
      onDiffRangeChange={(from, to) => setRange({ from, to })}
      authorLabel={authorLabel}
      reviewSubmitting={addReview.isPending}
      reviewError={reviewError}
      onAddReview={async (input) => {
        await addReview.mutateAsync(input);
      }}
      deleting={deleteRecord.isPending}
      deleteError={deleteError}
      onDelete={async () => {
        await deleteRecord.mutateAsync();
      }}
    />
  );
}
