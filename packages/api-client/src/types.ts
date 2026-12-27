export interface ApiDataEnvelope<T> {
  data: T;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
}

export interface ApiErrorEnvelope {
  error: ApiErrorDetail;
}

export type BffServiceName = "sdr-dashboard-bff" | "sdr-admin-bff";

export interface HealthResponse {
  status: "ok";
  service: BffServiceName;
}

export type AccountStatus = "waitlisted" | "active" | "inactive" | "suspended";
export type ApiKeyScope = "concepts:read" | "mcp:connect" | "sdr:read" | "sdr:write";
export type ApiKeyExpiration = "30d" | "90d" | "180d" | "366d" | "never";
export type ApiKeyStatus = "active" | "revoked" | "expired";
export type UsageWindowParam = "24h" | "7d" | "30d";

export interface AccountLimits {
  maxActiveKeys: number;
  requestsPerDay: number;
}

export interface AccountMembership {
  status: AccountStatus;
  tier: string;
  limits: AccountLimits;
}

export interface AccountSessionResponse {
  userId: string;
  account?: AccountMembership;
}

export interface AdminSessionResponse {
  userId: string;
  role: "admin";
}

export interface ApiKeySummary {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  status: ApiKeyStatus;
}

export interface ApiKeyInventoryResponse {
  keys: ApiKeySummary[];
  limits: {
    maxActiveKeys: number;
    defaultExpiration: ApiKeyExpiration;
  };
}

export interface CreateApiKeyRequest {
  name: string;
  scopes: ApiKeyScope[];
  expiration: ApiKeyExpiration;
}

export interface CreateApiKeyResponse {
  key: ApiKeySummary;
  secret: string;
}

export interface UsageBucket {
  label: string;
  cli: number;
  mcp: number;
  http: number;
}

export interface KeyUsageSummary {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  status: ApiKeyStatus;
  requests: number;
}

export interface UsageTelemetryResponse {
  window: UsageWindowParam;
  quota: {
    used: number;
    limit: number;
    resetsAt: string;
  };
  totals: {
    requests: number;
    cli: number;
    mcp: number;
    http: number;
    rateLimited: number;
    authErrors: number;
    successRate: number | null;
    latencyMs: { median: number; p95: number } | null;
  };
  series: UsageBucket[];
  byKey: KeyUsageSummary[];
}

export type QuickConnectMethod = "cli" | "mcp";

export type DeviceAuthStatus = "pending" | "approved" | "denied" | "consumed";

export interface DeviceAuthSessionResponse {
  userCode: string;
  clientName: string;
  requestedScopes: ApiKeyScope[];
  status: DeviceAuthStatus;
  expiresAt: string;
}

export type ApproveDeviceAuthRequest = CreateApiKeyRequest;

export interface ApproveDeviceAuthResponse {
  userCode: string;
  status: "approved";
}

export type SdrRecordStatus = "Proposed" | "Implemented" | "Superseded";
export type SdrRevisionMode = "deterministic" | "assisted" | "manual";
export type SdrReviewStatus = "comment" | "approved" | "changes_requested";

export interface SdrRecordSummary {
  sdrId: string;
  number: string;
  slug: string;
  title: string;
  status: SdrRecordStatus;
  decision?: string;
  supersedes?: string;
  catalogRefs: string[];
  revision: number;
  lastReviewed: string;
  createdAt: string;
  updatedAt: string;
}

export interface SdrRecordDetail extends SdrRecordSummary {
  markdown: string;
}

export interface SdrRecordListResponse {
  count: number;
  total: number;
  records: SdrRecordSummary[];
}

export interface SdrRecordSearchMatch {
  sdrId: string;
  number: string;
  slug: string;
  title: string;
  status: SdrRecordStatus;
  decision?: string;
  supersedes?: string;
  catalogRefs: string[];
  revision: number;
  lastReviewed: string;
  updatedAt: string;
  score: number;
  matchedTerms: string[];
}

export interface SdrRecordSearchResponse {
  query: string;
  count: number;
  matches: SdrRecordSearchMatch[];
}

export interface SdrRevisionSummary {
  sdrId: string;
  revision: number;
  mode: SdrRevisionMode;
  status: SdrRecordStatus;
  markdown: string;
  createdAt: string;
}

export interface SdrEvidenceSummary {
  evidenceId: string;
  sdrId: string;
  revision: number;
  sourceTool: string;
  recordedAt: string;
  environment: string;
  resolvedMarkers: number;
  createdAt: string;
}

export interface SdrReviewSummary {
  reviewId: string;
  sdrId: string;
  revision: number;
  authorLabel: string;
  status: SdrReviewStatus;
  body: string;
  createdAt: string;
}

export interface SdrRecordDetailResponse {
  record: SdrRecordDetail;
  revisions: SdrRevisionSummary[];
  evidence: SdrEvidenceSummary[];
  reviews: SdrReviewSummary[];
}

export interface SdrFrontmatterFieldDiff {
  field: string;
  before: string | number | string[] | null;
  after: string | number | string[] | null;
}

export interface SdrDiffLine {
  kind: "context" | "add" | "remove";
  oldLine?: number;
  newLine?: number;
  text: string;
}

export interface SdrDiffHunk {
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  lines: SdrDiffLine[];
}

export interface SdrSectionDiff {
  heading: string;
  status: "unchanged" | "added" | "removed" | "modified";
  addedLines: number;
  removedLines: number;
  hunks: SdrDiffHunk[];
}

export interface SdrRevisionDiffSummary {
  unchanged: boolean;
  frontmatterChanges: number;
  addedSections: number;
  removedSections: number;
  modifiedSections: number;
  unchangedSections: number;
  addedLines: number;
  removedLines: number;
  truncated?: boolean;
}

export interface SdrRevisionDiffResponse {
  sdrId: string;
  fromRevision: number;
  toRevision: number;
  frontmatter: SdrFrontmatterFieldDiff[];
  sections: SdrSectionDiff[];
  summary: SdrRevisionDiffSummary;
}

export interface CreateSdrReviewRequest {
  body: string;
  status?: SdrReviewStatus;
  authorLabel?: string;
  revision?: number;
}

export type DashboardAnalyticsEvent =
  | { name: "quick_connect_viewed"; occurredAt: string }
  | { name: "quick_connect_selected"; method: QuickConnectMethod; occurredAt: string }
  | { name: "experiment_exposed"; experiment: string; variant: string; occurredAt: string };
