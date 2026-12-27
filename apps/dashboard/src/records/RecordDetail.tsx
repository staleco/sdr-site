import type {
  CreateSdrReviewRequest,
  SdrRecordDetailResponse,
  SdrRevisionDiffResponse,
} from "@staleco/sdr-api-client";
import {
  Badge,
  Button,
  CopyButton,
  DataRow,
  FilterTabs,
  InlineAlert,
  Pill,
} from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { MarkdownDocument } from "./MarkdownDocument";
import styles from "./RecordDetail.module.css";
import { RecordReviews } from "./RecordReviews";
import { RecordRevisions } from "./RecordRevisions";

export type DetailTab = "document" | "revisions" | "reviews";

export interface RecordDetailProps {
  readonly data: SdrRecordDetailResponse;
  readonly activeTab: DetailTab;
  readonly onTabChange: (tab: DetailTab) => void;
  readonly fromRevision: number;
  readonly toRevision: number;
  readonly diff: SdrRevisionDiffResponse | null;
  readonly diffLoading: boolean;
  readonly diffError: boolean;
  readonly onDiffRangeChange: (from: number, to: number) => void;
  readonly authorLabel?: string;
  readonly reviewSubmitting: boolean;
  readonly reviewError?: string;
  readonly onAddReview: (input: CreateSdrReviewRequest) => Promise<void>;
  readonly deleting: boolean;
  readonly deleteError?: string;
  readonly onDelete: () => Promise<void>;
}

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function formatDate(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? DATE_FORMATTER.format(ms) : iso;
}

function downloadMarkdown(filename: string, markdown: string) {
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function RecordDetail({
  data,
  activeTab,
  onTabChange,
  fromRevision,
  toRevision,
  diff,
  diffLoading,
  diffError,
  onDiffRangeChange,
  authorLabel,
  reviewSubmitting,
  reviewError,
  onAddReview,
  deleting,
  deleteError,
  onDelete,
}: RecordDetailProps) {
  const { record, revisions, evidence, reviews } = data;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmOpen && !dialog.open) dialog.showModal();
    if (!confirmOpen && dialog.open) dialog.close();
  }, [confirmOpen]);

  const tabOptions = [
    { value: "document", label: "Document" },
    { value: "revisions", label: "Revisions & Diff", count: revisions.length },
    { value: "reviews", label: "Reviews & Evidence", count: reviews.length + evidence.length },
  ] as const;

  const safeFilename = `${record.number}-${record.slug.replace(/[^a-z0-9-]/gi, "") || "record"}.md`;

  return (
    <div className={styles.page}>
      <PageHeader
        compact
        title={`#${record.number} · ${record.title}`}
        description={`${record.slug} · Rev ${record.revision} · Updated ${formatDate(record.updatedAt)}`}
        actions={
          <div className={styles.headerActions}>
            <CopyButton text={record.markdown} label="Copy Markdown" />
            <Button
              variant="outline"
              type="button"
              onClick={() => downloadMarkdown(safeFilename, record.markdown)}
            >
              Download .md
            </Button>
            <Button variant="destructive" type="button" onClick={() => setConfirmOpen(true)}>
              Delete
            </Button>
            <Link className={styles.back} to="/records">
              ← Records
            </Link>
          </div>
        }
      />

      <div className={styles.metaBar}>
        <DataRow label="Status">
          <Badge treatment={record.status === "Implemented" ? "filled" : "outline"}>
            {record.status}
          </Badge>
        </DataRow>
        <DataRow label="Last reviewed">{record.lastReviewed}</DataRow>
        {record.decision && <DataRow label="Decision">{record.decision}</DataRow>}
        {record.supersedes && <DataRow label="Supersedes">{record.supersedes}</DataRow>}
        {record.catalogRefs.length > 0 && (
          <DataRow label="Catalog refs">
            <div className={styles.refPills}>
              {record.catalogRefs.map((ref) => (
                <Pill key={ref} tone="neutral">
                  {ref}
                </Pill>
              ))}
            </div>
          </DataRow>
        )}
      </div>

      <div className={styles.content}>
        <FilterTabs
          label="Record views"
          options={tabOptions}
          value={activeTab}
          onChange={onTabChange}
        />

        {activeTab === "document" && <MarkdownDocument markdown={record.markdown} />}
        {activeTab === "revisions" && (
          <RecordRevisions
            revisions={revisions}
            fromRevision={fromRevision}
            toRevision={toRevision}
            diff={diff}
            diffLoading={diffLoading}
            diffError={diffError}
            onRangeChange={onDiffRangeChange}
          />
        )}
        {activeTab === "reviews" && (
          <RecordReviews
            reviews={reviews}
            evidence={evidence}
            currentRevision={record.revision}
            authorLabel={authorLabel}
            submitting={reviewSubmitting}
            submitError={reviewError}
            onAddReview={onAddReview}
          />
        )}
      </div>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="delete-record-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!deleting) setConfirmOpen(false);
        }}
      >
        <h2 id="delete-record-title">Delete System Design Record?</h2>
        <p>
          Permanently remove{" "}
          <strong>
            #{record.number} {record.title}
          </strong>{" "}
          and all {revisions.length} stored revision{revisions.length === 1 ? "" : "s"} from your
          cloud workspace. Local Git copies are unaffected.
        </p>
        {deleteError && <InlineAlert tone="error">{deleteError}</InlineAlert>}
        <div className={styles.dialogActions}>
          <Button
            variant="destructive"
            type="button"
            disabled={deleting}
            onClick={() => void onDelete()}
          >
            {deleting ? "Deleting…" : "Delete record"}
          </Button>
          <Button
            variant="outline"
            type="button"
            disabled={deleting}
            onClick={() => setConfirmOpen(false)}
          >
            Cancel
          </Button>
        </div>
      </dialog>
    </div>
  );
}
