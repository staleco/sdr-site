import type {
  CreateSdrReviewRequest,
  SdrEvidenceSummary,
  SdrReviewStatus,
  SdrReviewSummary,
} from "@staleco/sdr-api-client";
import { Badge, InlineAlert, Segments, SplitTileAction } from "@staleco/sdr-components";
import { type FormEvent, useState } from "react";
import styles from "./RecordDetail.module.css";

export interface RecordReviewsProps {
  readonly reviews: readonly SdrReviewSummary[];
  readonly evidence: readonly SdrEvidenceSummary[];
  readonly currentRevision: number;
  readonly authorLabel?: string;
  readonly submitting: boolean;
  readonly submitError?: string;
  readonly onAddReview: (input: CreateSdrReviewRequest) => Promise<void>;
}

const REVIEW_STATUS_OPTIONS = [
  { value: "comment", label: "Comment" },
  { value: "approved", label: "Approved" },
  { value: "changes_requested", label: "Changes requested" },
] as const;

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

function reviewLabel(status: SdrReviewStatus): string {
  if (status === "approved") return "Approved";
  if (status === "changes_requested") return "Changes requested";
  return "Comment";
}

export function RecordReviews({
  reviews,
  evidence,
  currentRevision,
  authorLabel,
  submitting,
  submitError,
  onAddReview,
}: RecordReviewsProps) {
  const [status, setStatus] = useState<SdrReviewStatus>("comment");
  const [body, setBody] = useState("");
  const [attempted, setAttempted] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    const trimmed = body.trim();
    if (submitting || !trimmed || [...trimmed].length > 4000) return;
    try {
      await onAddReview({
        body: trimmed,
        status,
        revision: currentRevision,
        ...(authorLabel?.trim() ? { authorLabel: authorLabel.trim().slice(0, 80) } : {}),
      });
      setBody("");
      setStatus("comment");
      setAttempted(false);
    } catch {
      // Handled by parent submitError state.
    }
  }

  return (
    <div className={styles.reviewsLayout}>
      <section className={styles.panel} aria-label="Reviews">
        <h3 className={styles.panelHeading}>Review Notes ({reviews.length})</h3>

        <form className={styles.reviewForm} onSubmit={submit}>
          {submitError && <InlineAlert tone="error">{submitError}</InlineAlert>}
          <Segments
            label="Review verdict"
            options={REVIEW_STATUS_OPTIONS}
            value={status}
            onChange={setStatus}
            disabled={submitting}
          />
          <label className={styles.textareaLabel} htmlFor="sdr-review-body">
            Review note for Rev {currentRevision}
          </label>
          <textarea
            id="sdr-review-body"
            className={styles.textarea}
            rows={4}
            maxLength={4000}
            value={body}
            disabled={submitting}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Record assumptions, follow-up questions, or sign-off notes…"
          />
          {attempted && !body.trim() && (
            <InlineAlert tone="error">Enter a review note before submitting.</InlineAlert>
          )}
          <div>
            <SplitTileAction
              label={submitting ? "Posting…" : "Post Review"}
              treatment="split"
              icon="+"
              type="submit"
              disabled={submitting}
            />
          </div>
        </form>

        {reviews.length === 0 ? (
          <p className={styles.mutedCopy}>No review notes recorded for this SDR yet.</p>
        ) : (
          <ul className={styles.reviewList}>
            {reviews.map((review) => (
              <li key={review.reviewId} className={styles.reviewCard}>
                <div className={styles.reviewHead}>
                  <strong>{review.authorLabel}</strong>
                  <Badge treatment={review.status === "approved" ? "filled" : "outline"}>
                    {reviewLabel(review.status)}
                  </Badge>
                  <span className={styles.timestamp}>
                    Rev {review.revision} · {formatDate(review.createdAt)}
                  </span>
                </div>
                <p className={styles.reviewBody}>{review.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.panel} aria-label="Attached evidence">
        <h3 className={styles.panelHeading}>Attached Evidence ({evidence.length})</h3>
        {evidence.length === 0 ? (
          <p className={styles.mutedCopy}>
            No benchmark evidence attached yet. Attach benchmark runs from the CLI or MCP to verify
            measured performance targets.
          </p>
        ) : (
          <ul className={styles.evidenceList}>
            {evidence.map((item) => (
              <li key={item.evidenceId} className={styles.evidenceCard}>
                <div className={styles.reviewHead}>
                  <strong className={styles.monoStrong}>{item.sourceTool}</strong>
                  <Badge treatment="outline">Rev {item.revision}</Badge>
                  <span className={styles.timestamp}>{formatDate(item.recordedAt)}</span>
                </div>
                <p className={styles.mutedCopy}>
                  {item.environment || "Unspecified environment"} · {item.resolvedMarkers} marker
                  {item.resolvedMarkers === 1 ? "" : "s"} resolved
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
