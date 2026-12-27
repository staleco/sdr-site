import type { SdrRecordStatus, SdrRecordSummary } from "@staleco/sdr-api-client";
import {
  Badge,
  CodePanel,
  DataTable,
  EmptyState,
  FilterBar,
  FilterTabs,
  InlineAlert,
  Pill,
  type TableColumn,
  TextField,
} from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { PageHeader } from "../components/PageHeader";
import styles from "./RecordsInventory.module.css";

export type StatusFilter = "all" | SdrRecordStatus;

export interface RecordInventoryRow {
  readonly sdrId: string;
  readonly number: string;
  readonly slug: string;
  readonly title: string;
  readonly status: SdrRecordStatus;
  readonly catalogRefs: readonly string[];
  readonly revision: number;
  readonly updatedAt: string;
  readonly matchedTerms?: readonly string[];
}

export interface RecordsInventoryProps {
  readonly rows: readonly RecordInventoryRow[] | null;
  readonly total: number;
  readonly loading: boolean;
  readonly status: StatusFilter;
  readonly search: string;
  readonly isSearchActive: boolean;
  readonly onStatusChange: (status: StatusFilter) => void;
  readonly onSearchChange: (value: string) => void;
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

function statusTreatment(status: SdrRecordStatus): "filled" | "outline" | "muted" {
  if (status === "Implemented") return "filled";
  if (status === "Superseded") return "muted";
  return "outline";
}

export function summaryToRow(record: SdrRecordSummary): RecordInventoryRow {
  return {
    sdrId: record.sdrId,
    number: record.number,
    slug: record.slug,
    title: record.title,
    status: record.status,
    catalogRefs: record.catalogRefs,
    revision: record.revision,
    updatedAt: record.updatedAt,
  };
}

const STATUS_OPTIONS = [
  { value: "all", label: "All" },
  { value: "Proposed", label: "Proposed" },
  { value: "Implemented", label: "Implemented" },
  { value: "Superseded", label: "Superseded" },
] as const;

const COLUMNS: readonly TableColumn<RecordInventoryRow>[] = [
  {
    id: "record",
    label: "Record",
    render: (row) => (
      <div className={styles.recordCell}>
        <Link to="/records/$sdrId" params={{ sdrId: row.sdrId }} className={styles.recordLink}>
          <span className={styles.recordNumber}>#{row.number}</span>
          <span>{row.title}</span>
        </Link>
        <span className={styles.recordSlug}>{row.slug}</span>
        {row.matchedTerms && row.matchedTerms.length > 0 && (
          <span className={styles.matchedTerms}>Matched: {row.matchedTerms.join(", ")}</span>
        )}
      </div>
    ),
  },
  {
    id: "status",
    label: "Status",
    render: (row) => <Badge treatment={statusTreatment(row.status)}>{row.status}</Badge>,
  },
  {
    id: "revision",
    label: "Revision",
    render: (row) => <span className={styles.mono}>Rev {row.revision}</span>,
  },
  {
    id: "refs",
    label: "Catalog Refs",
    render: (row) =>
      row.catalogRefs.length > 0 ? (
        <div className={styles.refs}>
          {row.catalogRefs.slice(0, 3).map((ref) => (
            <Pill key={ref} tone="neutral">
              {ref}
            </Pill>
          ))}
          {row.catalogRefs.length > 3 && (
            <span className={styles.moreRefs}>+{row.catalogRefs.length - 3}</span>
          )}
        </div>
      ) : (
        <span className={styles.muted}>—</span>
      ),
  },
  {
    id: "updated",
    label: "Updated",
    render: (row) => <span className={styles.mono}>{formatDate(row.updatedAt)}</span>,
  },
];

export function RecordsInventory({
  rows,
  total,
  loading,
  status,
  search,
  isSearchActive,
  onStatusChange,
  onSearchChange,
}: RecordsInventoryProps) {
  const showEmptyWorkspace =
    rows !== null && rows.length === 0 && !loading && status === "all" && !isSearchActive;

  return (
    <div className={styles.page}>
      <PageHeader
        compact
        title="Records"
        description="Hosted System Design Records synced from the SDR CLI and MCP server."
        actions={
          rows !== null ? (
            <span className={styles.count}>
              {isSearchActive
                ? `${rows.length} match${rows.length === 1 ? "" : "es"}`
                : `${total} stored`}
            </span>
          ) : null
        }
      />

      <div className={styles.body}>
        <FilterBar>
          <FilterTabs
            label="Record status"
            options={STATUS_OPTIONS}
            value={status}
            onChange={onStatusChange}
            disabled={rows === null && !loading}
          />
          <div className={styles.searchWrap}>
            <TextField
              compact
              type="search"
              label="Search records"
              placeholder="Search titles, decisions, or refs…"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </div>
        </FilterBar>

        {rows === null && !loading ? (
          <InlineAlert tone="info">
            Hosted SDR workspace records are currently unavailable.
          </InlineAlert>
        ) : loading && rows === null ? (
          <output className={styles.loading}>Loading workspace records…</output>
        ) : showEmptyWorkspace ? (
          <EmptyState
            heading="No stored System Design Records yet"
            footer={
              <CodePanel
                label="CLI · Sync your first SDR"
                code="sdr init && sdr design && sdr generate"
              />
            }
          >
            Generate and sync your first System Design Record from the CLI or an MCP-connected
            coding agent using an API key with <code>sdr:write</code> scope.
          </EmptyState>
        ) : (
          <DataTable
            caption="Stored System Design Records"
            hideCaption
            columns={COLUMNS}
            rows={rows ?? []}
            rowKey={(row) => row.sdrId}
            rowState={(row) => (row.status === "Superseded" ? "muted" : "standard")}
            layout="detailed"
            empty={
              <p className={styles.noMatch}>No records match the current filter or search query.</p>
            }
          />
        )}
      </div>
    </div>
  );
}
