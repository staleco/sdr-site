import type {
  CreateSdrReviewRequest,
  SdrDiffHunk,
  SdrDiffLine,
  SdrEvidenceSummary,
  SdrFrontmatterFieldDiff,
  SdrRecordDetail,
  SdrRecordDetailResponse,
  SdrRecordListResponse,
  SdrRecordSearchMatch,
  SdrRecordSearchResponse,
  SdrRecordStatus,
  SdrRecordSummary,
  SdrReviewStatus,
  SdrReviewSummary,
  SdrRevisionDiffResponse,
  SdrRevisionDiffSummary,
  SdrRevisionMode,
  SdrRevisionSummary,
  SdrSectionDiff,
} from "./types";

export const SDR_RECORD_STATUSES: readonly SdrRecordStatus[] = [
  "Proposed",
  "Implemented",
  "Superseded",
];
export const SDR_REVISION_MODES: readonly SdrRevisionMode[] = [
  "deterministic",
  "assisted",
  "manual",
];
export const SDR_REVIEW_STATUSES: readonly SdrReviewStatus[] = [
  "comment",
  "approved",
  "changes_requested",
];

const SDR_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{2,63}$/;
const SDR_NUMBER_PATTERN = /^\d{4}$/;
const MAX_RECORDS = 100;
const MAX_MARKDOWN_CHARS = 512_000;
const MAX_REVIEW_BODY_CHARS = 4_000;
const MAX_REVIEW_AUTHOR_CHARS = 80;

const REVIEW_KEYS = new Set(["body", "status", "authorLabel", "revision"]);
const SUMMARY_KEYS = new Set([
  "sdrId",
  "number",
  "slug",
  "title",
  "status",
  "decision",
  "supersedes",
  "catalogRefs",
  "revision",
  "lastReviewed",
  "createdAt",
  "updatedAt",
]);
const SEARCH_MATCH_KEYS = new Set([
  "sdrId",
  "number",
  "slug",
  "title",
  "status",
  "decision",
  "supersedes",
  "catalogRefs",
  "revision",
  "lastReviewed",
  "updatedAt",
  "score",
  "matchedTerms",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function hasOnlyKeys(obj: Record<string, unknown>, allowed: ReadonlySet<string>): boolean {
  return Object.keys(obj).every((key) => allowed.has(key));
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1;
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isLineText(value: unknown, min: number, max: number): value is string {
  return (
    typeof value === "string" &&
    value.length >= min &&
    value.length <= max &&
    !/[\r\n\0]/.test(value)
  );
}

function isStringArray(value: unknown, maxItems: number, maxItemLen: number): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maxItems &&
    value.every((item) => isLineText(item, 1, maxItemLen))
  );
}

export function isValidSdrId(value: unknown): value is string {
  return typeof value === "string" && SDR_ID_PATTERN.test(value);
}

export function isSdrRecordStatus(value: unknown): value is SdrRecordStatus {
  return typeof value === "string" && (SDR_RECORD_STATUSES as readonly string[]).includes(value);
}

export function isSdrRevisionMode(value: unknown): value is SdrRevisionMode {
  return typeof value === "string" && (SDR_REVISION_MODES as readonly string[]).includes(value);
}

export function isSdrReviewStatus(value: unknown): value is SdrReviewStatus {
  return typeof value === "string" && (SDR_REVIEW_STATUSES as readonly string[]).includes(value);
}

export function isSdrRecordSummary(value: unknown): value is SdrRecordSummary {
  if (!isRecord(value) || !hasOnlyKeys(value, SUMMARY_KEYS)) return false;
  return (
    isValidSdrId(value.sdrId) &&
    typeof value.number === "string" &&
    SDR_NUMBER_PATTERN.test(value.number) &&
    isLineText(value.slug, 1, 80) &&
    isLineText(value.title, 1, 160) &&
    isSdrRecordStatus(value.status) &&
    (value.decision === undefined || isLineText(value.decision, 0, 500)) &&
    (value.supersedes === undefined || isLineText(value.supersedes, 0, 128)) &&
    isStringArray(value.catalogRefs, 100, 128) &&
    isPositiveInt(value.revision) &&
    isLineText(value.lastReviewed, 1, 64) &&
    isLineText(value.createdAt, 1, 64) &&
    isLineText(value.updatedAt, 1, 64)
  );
}

export function isSdrRecordListResponse(value: unknown): value is SdrRecordListResponse {
  return (
    isRecord(value) &&
    Object.keys(value).length === 3 &&
    isNonNegativeInt(value.count) &&
    isNonNegativeInt(value.total) &&
    Array.isArray(value.records) &&
    value.records.length <= MAX_RECORDS &&
    value.records.every(isSdrRecordSummary)
  );
}

function isSdrRecordSearchMatch(value: unknown): value is SdrRecordSearchMatch {
  if (!isRecord(value) || !hasOnlyKeys(value, SEARCH_MATCH_KEYS)) return false;
  return (
    isValidSdrId(value.sdrId) &&
    typeof value.number === "string" &&
    SDR_NUMBER_PATTERN.test(value.number) &&
    isLineText(value.slug, 1, 80) &&
    isLineText(value.title, 1, 160) &&
    isSdrRecordStatus(value.status) &&
    (value.decision === undefined || isLineText(value.decision, 0, 500)) &&
    (value.supersedes === undefined || isLineText(value.supersedes, 0, 128)) &&
    isStringArray(value.catalogRefs, 100, 128) &&
    isPositiveInt(value.revision) &&
    isLineText(value.lastReviewed, 1, 64) &&
    isLineText(value.updatedAt, 1, 64) &&
    typeof value.score === "number" &&
    Number.isFinite(value.score) &&
    isStringArray(value.matchedTerms, 32, 64)
  );
}

export function isSdrRecordSearchResponse(value: unknown): value is SdrRecordSearchResponse {
  return (
    isRecord(value) &&
    Object.keys(value).length === 3 &&
    isLineText(value.query, 1, 200) &&
    isNonNegativeInt(value.count) &&
    Array.isArray(value.matches) &&
    value.matches.length <= 50 &&
    value.matches.every(isSdrRecordSearchMatch)
  );
}

const DETAIL_KEYS = new Set([...SUMMARY_KEYS, "markdown"]);

export function isSdrRecordDetail(value: unknown): value is SdrRecordDetail {
  if (!isRecord(value) || !hasOnlyKeys(value, DETAIL_KEYS)) return false;
  const { markdown, ...summary } = value;
  return (
    typeof markdown === "string" &&
    markdown.length > 0 &&
    markdown.length <= MAX_MARKDOWN_CHARS &&
    isSdrRecordSummary(summary)
  );
}

export function isSdrRevisionSummary(value: unknown): value is SdrRevisionSummary {
  return (
    isRecord(value) &&
    Object.keys(value).length === 6 &&
    isValidSdrId(value.sdrId) &&
    isPositiveInt(value.revision) &&
    isSdrRevisionMode(value.mode) &&
    isSdrRecordStatus(value.status) &&
    typeof value.markdown === "string" &&
    value.markdown.length > 0 &&
    value.markdown.length <= MAX_MARKDOWN_CHARS &&
    isLineText(value.createdAt, 1, 64)
  );
}

export function isSdrEvidenceSummary(value: unknown): value is SdrEvidenceSummary {
  return (
    isRecord(value) &&
    Object.keys(value).length === 8 &&
    isLineText(value.evidenceId, 1, 80) &&
    isValidSdrId(value.sdrId) &&
    isPositiveInt(value.revision) &&
    isLineText(value.sourceTool, 1, 64) &&
    isLineText(value.recordedAt, 1, 64) &&
    isLineText(value.environment, 0, 160) &&
    isNonNegativeInt(value.resolvedMarkers) &&
    isLineText(value.createdAt, 1, 64)
  );
}

export function isSdrReviewSummary(value: unknown): value is SdrReviewSummary {
  return (
    isRecord(value) &&
    Object.keys(value).length === 7 &&
    isLineText(value.reviewId, 1, 80) &&
    isValidSdrId(value.sdrId) &&
    isPositiveInt(value.revision) &&
    isLineText(value.authorLabel, 1, MAX_REVIEW_AUTHOR_CHARS) &&
    isSdrReviewStatus(value.status) &&
    typeof value.body === "string" &&
    value.body.length >= 1 &&
    value.body.length <= MAX_REVIEW_BODY_CHARS &&
    isLineText(value.createdAt, 1, 64)
  );
}

export function isSdrRecordDetailResponse(value: unknown): value is SdrRecordDetailResponse {
  return (
    isRecord(value) &&
    Object.keys(value).length === 4 &&
    isSdrRecordDetail(value.record) &&
    Array.isArray(value.revisions) &&
    value.revisions.length <= 200 &&
    value.revisions.every(isSdrRevisionSummary) &&
    Array.isArray(value.evidence) &&
    value.evidence.length <= 200 &&
    value.evidence.every(isSdrEvidenceSummary) &&
    Array.isArray(value.reviews) &&
    value.reviews.length <= 100 &&
    value.reviews.every(isSdrReviewSummary)
  );
}

function isDiffValue(value: unknown): value is string | number | string[] | null {
  return (
    value === null ||
    typeof value === "string" ||
    (typeof value === "number" && Number.isFinite(value)) ||
    (Array.isArray(value) && value.every((item) => typeof item === "string"))
  );
}

function isFrontmatterDiff(value: unknown): value is SdrFrontmatterFieldDiff {
  return (
    isRecord(value) &&
    Object.keys(value).length === 3 &&
    isLineText(value.field, 1, 64) &&
    isDiffValue(value.before) &&
    isDiffValue(value.after)
  );
}

function isDiffLine(value: unknown): value is SdrDiffLine {
  if (!isRecord(value)) return false;
  const kind = value.kind;
  return (
    (kind === "context" || kind === "add" || kind === "remove") &&
    (value.oldLine === undefined || isPositiveInt(value.oldLine)) &&
    (value.newLine === undefined || isPositiveInt(value.newLine)) &&
    typeof value.text === "string"
  );
}

function isDiffHunk(value: unknown): value is SdrDiffHunk {
  return (
    isRecord(value) &&
    Object.keys(value).length === 5 &&
    isNonNegativeInt(value.oldStart) &&
    isNonNegativeInt(value.oldCount) &&
    isNonNegativeInt(value.newStart) &&
    isNonNegativeInt(value.newCount) &&
    Array.isArray(value.lines) &&
    value.lines.every(isDiffLine)
  );
}

function isSectionDiff(value: unknown): value is SdrSectionDiff {
  if (!isRecord(value) || Object.keys(value).length !== 5) return false;
  const status = value.status;
  return (
    typeof value.heading === "string" &&
    (status === "unchanged" ||
      status === "added" ||
      status === "removed" ||
      status === "modified") &&
    isNonNegativeInt(value.addedLines) &&
    isNonNegativeInt(value.removedLines) &&
    Array.isArray(value.hunks) &&
    value.hunks.every(isDiffHunk)
  );
}

function isDiffSummary(value: unknown): value is SdrRevisionDiffSummary {
  if (!isRecord(value)) return false;
  return (
    typeof value.unchanged === "boolean" &&
    isNonNegativeInt(value.frontmatterChanges) &&
    isNonNegativeInt(value.addedSections) &&
    isNonNegativeInt(value.removedSections) &&
    isNonNegativeInt(value.modifiedSections) &&
    isNonNegativeInt(value.unchangedSections) &&
    isNonNegativeInt(value.addedLines) &&
    isNonNegativeInt(value.removedLines) &&
    (value.truncated === undefined || typeof value.truncated === "boolean")
  );
}

export function isSdrRevisionDiffResponse(value: unknown): value is SdrRevisionDiffResponse {
  return (
    isRecord(value) &&
    Object.keys(value).length === 6 &&
    isValidSdrId(value.sdrId) &&
    isPositiveInt(value.fromRevision) &&
    isPositiveInt(value.toRevision) &&
    Array.isArray(value.frontmatter) &&
    value.frontmatter.every(isFrontmatterDiff) &&
    Array.isArray(value.sections) &&
    value.sections.every(isSectionDiff) &&
    isDiffSummary(value.summary)
  );
}

export function isCreateSdrReviewRequest(value: unknown): value is CreateSdrReviewRequest {
  if (!isRecord(value) || !hasOnlyKeys(value, REVIEW_KEYS)) return false;
  if (typeof value.body !== "string") return false;
  const trimmed = value.body.trim();
  if (trimmed.length < 1 || [...trimmed].length > MAX_REVIEW_BODY_CHARS) return false;
  if (value.status !== undefined && !isSdrReviewStatus(value.status)) return false;
  if (value.authorLabel !== undefined) {
    if (!isLineText(value.authorLabel, 1, MAX_REVIEW_AUTHOR_CHARS)) return false;
    if (value.authorLabel.trim().length < 1) return false;
  }
  if (value.revision !== undefined && !isPositiveInt(value.revision)) return false;
  return true;
}
