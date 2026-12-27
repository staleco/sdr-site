import type { SdrRevisionDiffResponse, SdrRevisionSummary } from "@staleco/sdr-api-client";
import { Badge, InlineAlert } from "@staleco/sdr-components";
import styles from "./RecordDetail.module.css";

export interface RecordRevisionsProps {
  readonly revisions: readonly SdrRevisionSummary[];
  readonly fromRevision: number;
  readonly toRevision: number;
  readonly diff: SdrRevisionDiffResponse | null;
  readonly diffLoading: boolean;
  readonly diffError: boolean;
  readonly onRangeChange: (from: number, to: number) => void;
}

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

function formatTimestamp(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? DATE_FORMATTER.format(ms) : iso;
}

function formatDiffValue(value: string | number | string[] | null): string {
  if (value === null) return "—";
  if (Array.isArray(value)) return value.length ? value.join(", ") : "[]";
  return String(value);
}

export function RecordRevisions({
  revisions,
  fromRevision,
  toRevision,
  diff,
  diffLoading,
  diffError,
  onRangeChange,
}: RecordRevisionsProps) {
  const sorted = [...revisions].sort((a, b) => b.revision - a.revision);

  return (
    <div className={styles.revisionsLayout}>
      <section className={styles.panel} aria-label="Revision history">
        <h3 className={styles.panelHeading}>Revision History ({revisions.length})</h3>
        <ol className={styles.revisionList}>
          {sorted.map((rev) => (
            <li key={rev.revision} className={styles.revisionRow}>
              <div className={styles.revisionMeta}>
                <strong className={styles.monoStrong}>Rev {rev.revision}</strong>
                <Badge treatment="outline">{rev.mode}</Badge>
                <Badge treatment={rev.status === "Implemented" ? "filled" : "muted"}>
                  {rev.status}
                </Badge>
              </div>
              <span className={styles.timestamp}>{formatTimestamp(rev.createdAt)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.panel} aria-label="Revision diff">
        <div className={styles.diffHeader}>
          <h3 className={styles.panelHeading}>Compare Revisions</h3>
          {revisions.length >= 2 && (
            <div className={styles.diffControls}>
              <label className={styles.selectLabel}>
                From
                <select
                  aria-label="From revision"
                  value={fromRevision}
                  onChange={(event) => onRangeChange(Number(event.target.value), toRevision)}
                >
                  {sorted.map((rev) => (
                    <option key={rev.revision} value={rev.revision}>
                      Rev {rev.revision}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.selectLabel}>
                To
                <select
                  aria-label="To revision"
                  value={toRevision}
                  onChange={(event) => onRangeChange(fromRevision, Number(event.target.value))}
                >
                  {sorted.map((rev) => (
                    <option key={rev.revision} value={rev.revision}>
                      Rev {rev.revision}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        {revisions.length < 2 ? (
          <p className={styles.mutedCopy}>
            Only one revision exists so far. Sync a new revision via the CLI or MCP to compare
            changes here.
          </p>
        ) : diffLoading ? (
          <output className={styles.mutedCopy}>Computing diff…</output>
        ) : diffError ? (
          <InlineAlert tone="error">Could not load revision diff.</InlineAlert>
        ) : diff ? (
          <div className={styles.diffBody}>
            <p className={styles.diffSummary}>
              {diff.summary.unchanged
                ? "No differences between selected revisions."
                : `+${diff.summary.addedLines} / -${diff.summary.removedLines} lines · ${diff.summary.frontmatterChanges} metadata change${diff.summary.frontmatterChanges === 1 ? "" : "s"}`}
            </p>

            {diff.frontmatter.length > 0 && (
              <div className={styles.frontmatterDiff}>
                {diff.frontmatter.map((item) => (
                  <div key={item.field} className={styles.fmRow}>
                    <code>{item.field}</code>
                    <span className={styles.diffRemoved}>− {formatDiffValue(item.before)}</span>
                    <span className={styles.diffAdded}>+ {formatDiffValue(item.after)}</span>
                  </div>
                ))}
              </div>
            )}

            {diff.sections
              .filter((section) => section.status !== "unchanged")
              .map((section) => (
                <div key={section.heading} className={styles.sectionDiff}>
                  <div className={styles.sectionDiffHead}>
                    <strong>{section.heading}</strong>
                    <Badge treatment="outline">{section.status}</Badge>
                  </div>
                  {section.hunks.map((hunk) => (
                    <pre
                      key={`${section.heading}-${hunk.oldStart}-${hunk.newStart}`}
                      className={styles.hunkPre}
                    >
                      {hunk.lines.map((line) => (
                        <div
                          key={`${line.kind}-${line.oldLine ?? "n"}-${line.newLine ?? "n"}-${line.text.slice(0, 16)}`}
                          className={
                            line.kind === "add"
                              ? styles.lineAdd
                              : line.kind === "remove"
                                ? styles.lineRemove
                                : styles.lineContext
                          }
                        >
                          {line.kind === "add" ? "+ " : line.kind === "remove" ? "- " : "  "}
                          {line.text}
                        </div>
                      ))}
                    </pre>
                  ))}
                </div>
              ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
