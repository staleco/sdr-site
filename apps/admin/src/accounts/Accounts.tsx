import { ApiError } from "@staleco/sdr-api-client";
import {
  type AdminAccountEnroll,
  type AdminAccountSearch,
  type AdminAccountStatusChange,
  isAdminAccountSearch,
} from "@staleco/sdr-api-client/accounts";
import { Button, InlineAlert, MetricCard, Segments, TextField } from "@staleco/sdr-components";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { buildAdminSignInUrl } from "../lib/accounts-url";
import { adminApiClient } from "../lib/api";
import { adminBffKeys } from "../lib/query-keys";
import layout from "../routes/index.module.css";
import { AccountList, STATUS_LABELS } from "./AccountList";
import styles from "./Accounts.module.css";
import { EnrollAccountCard } from "./EnrollAccountCard";

const initialFilter: AdminAccountSearch = { status: "all", search: "", after: 0 };

function isDenied(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

function statusChangeError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 400 || error.status === 415) {
      return "Check the account ID and status, then try again.";
    }
    if (error.status === 404) return "Account not found. Refresh the list and try again.";
    if (error.status === 409) return "Account status changed elsewhere. Refresh before retrying.";
    if (error.status === 429) return "Too many requests. Wait before trying again.";
    if (error.status === 503) return "Accounts service unavailable. Retry once connected.";
  }
  return "Status change unconfirmed. Refresh the list before trying again.";
}

function enrollError(error: unknown, userId?: string) {
  if (error instanceof ApiError) {
    if (error.status === 400 || error.status === 415) {
      return "Enter a valid Clerk user ID (for example, user_2x8kLm9pQrStUvWxYz4a).";
    }
    if (error.status === 409) {
      const target = userId ? `Account ${userId}` : "That account";
      return `${target} is already enrolled. Update its status in the directory below.`;
    }
    if (error.status === 429) return "Too many requests. Wait before trying again.";
    if (error.status === 503) return "Accounts service unavailable. Retry once connected.";
  }
  return "Account enrollment unconfirmed. Refresh the list before trying again.";
}

function useAccountsDirectory() {
  const client = useQueryClient();
  const [filter, setFilter] = useState(initialFilter);
  const [history, setHistory] = useState<number[]>([]);
  const [enrollInvalid, setEnrollInvalid] = useState(false);

  const statusMutation = useMutation({
    mutationFn: (change: AdminAccountStatusChange) => adminApiClient.updateAccountStatus(change),
    retry: false,
    onSettled: async (_data, error) => {
      if (!isDenied(error)) {
        await client.invalidateQueries({ queryKey: adminBffKeys.accounts() });
      }
    },
  });

  const enrollMutation = useMutation({
    mutationFn: (input: AdminAccountEnroll) => adminApiClient.enrollAccount(input),
    retry: false,
    onSettled: async (_data, error) => {
      if (!isDenied(error)) {
        await client.invalidateQueries({ queryKey: adminBffKeys.accounts() });
      }
    },
  });

  const result = useQuery({
    queryKey: adminBffKeys.accountPage(filter),
    queryFn: ({ signal }) => adminApiClient.searchAccounts(filter, signal),
    enabled: (query) =>
      !isDenied(statusMutation.error) &&
      !isDenied(enrollMutation.error) &&
      !isDenied(query.state.error),
    gcTime: 0,
  });

  const busy = statusMutation.isPending || enrollMutation.isPending;

  function resetFeedback() {
    setEnrollInvalid(false);
    statusMutation.reset();
    enrollMutation.reset();
  }

  function navigate(next: AdminAccountSearch, nextHistory: number[] = []) {
    resetFeedback();
    setHistory(nextHistory);
    setFilter(next);
  }

  function updateStatus(change: AdminAccountStatusChange) {
    if (busy) return;
    setEnrollInvalid(false);
    enrollMutation.reset();
    statusMutation.mutate(change);
  }

  function enrollAccount(input: AdminAccountEnroll, onSuccess: () => void) {
    if (busy) return;
    setEnrollInvalid(false);
    statusMutation.reset();
    enrollMutation.mutate(input, { onSuccess });
  }

  const data = result.isSuccess ? result.data : undefined;
  const nextCursor = data?.hasMore ? data.nextAfter : null;

  return {
    filter,
    result,
    data,
    busy,
    enrollInvalid,
    setEnrollInvalid: (invalid: boolean) => {
      if (invalid) {
        statusMutation.reset();
        enrollMutation.reset();
      }
      setEnrollInvalid(invalid);
    },
    statusMutation,
    enrollMutation,
    resetFeedback,
    navigate,
    updateStatus,
    enrollAccount,
    page: history.length + 1,
    back: () => navigate({ ...filter, after: history.at(-1) ?? 0 }, history.slice(0, -1)),
    next: () => {
      if (nextCursor !== null)
        navigate({ ...filter, after: nextCursor }, [...history, filter.after]);
    },
  };
}

type Directory = ReturnType<typeof useAccountsDirectory>;

function SearchForm({
  filter,
  busy,
  apply,
}: {
  filter: AdminAccountSearch;
  busy: boolean;
  apply: (next: AdminAccountSearch) => void;
}) {
  const [search, setSearch] = useState(filter.search);
  const [invalid, setInvalid] = useState(false);

  return (
    <form
      className={styles.search}
      aria-label="Search accounts"
      onSubmit={(event) => {
        event.preventDefault();
        const next: AdminAccountSearch = { ...filter, search: search.trim(), after: 0 };
        if (isAdminAccountSearch(next)) apply(next);
        else setInvalid(true);
      }}
    >
      <TextField
        label="Search by user ID"
        type="search"
        placeholder="Clerk user ID or substring"
        value={search}
        disabled={busy}
        autoComplete="off"
        spellCheck={false}
        maxLength={254}
        error={invalid ? "Check the search query for spaces or unsupported characters." : undefined}
        onChange={(event) => {
          setSearch(event.target.value);
          setInvalid(false);
        }}
      />
      <Button type="submit" variant="outline" disabled={busy}>
        Search
      </Button>
    </form>
  );
}

function MutationFeedback({
  enrollInvalid,
  enrollErrorId,
  enrollMutation,
  statusMutation,
}: Pick<Directory, "enrollInvalid" | "enrollMutation" | "statusMutation"> & {
  enrollErrorId: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const enrollSettled = enrollMutation.isSuccess || enrollMutation.isError;
  const statusSettled = statusMutation.isSuccess || statusMutation.isError;
  const visible = enrollInvalid || enrollSettled || statusSettled;

  useEffect(() => {
    if (enrollSettled || statusSettled) ref.current?.focus();
  }, [enrollSettled, statusSettled]);

  if (!visible) return null;

  if (enrollInvalid) {
    return (
      <div className={styles.feedback} id={enrollErrorId}>
        <InlineAlert tone="error">
          Enter a valid Clerk user ID (for example, user_2x8kLm9pQrStUvWxYz4a).
        </InlineAlert>
      </div>
    );
  }

  if (enrollSettled) {
    return (
      <div className={styles.feedback} ref={ref} tabIndex={-1}>
        {enrollMutation.isError ? (
          <InlineAlert tone="error">
            {enrollError(enrollMutation.error, enrollMutation.variables?.userId)}
          </InlineAlert>
        ) : (
          <InlineAlert tone="success">
            Account {enrollMutation.data.userId} enrolled as{" "}
            {STATUS_LABELS[enrollMutation.data.status]} on the Free tier.
          </InlineAlert>
        )}
      </div>
    );
  }

  return (
    <div className={styles.feedback} ref={ref} tabIndex={-1}>
      {statusMutation.isError ? (
        <InlineAlert tone="error">{statusChangeError(statusMutation.error)}</InlineAlert>
      ) : (
        <InlineAlert tone="success">
          Account {statusMutation.data?.userId} is now{" "}
          {statusMutation.data ? STATUS_LABELS[statusMutation.data.status] : "updated"}.
        </InlineAlert>
      )}
    </div>
  );
}

function Results({ result, data, busy, updateStatus }: Directory) {
  if (result.isPending) return <InlineAlert>Loading accounts…</InlineAlert>;
  if (result.isError) {
    if (result.error instanceof ApiError && result.error.status === 400) {
      return (
        <InlineAlert tone="error">
          Check the search query for spaces or unsupported characters.
        </InlineAlert>
      );
    }
    if (result.error instanceof ApiError && result.error.status === 503) {
      return (
        <InlineAlert tone="warning">
          Account controls are unavailable because the SDR backend is not connected.
        </InlineAlert>
      );
    }
    return <InlineAlert tone="error">Accounts unavailable. Refresh to retry.</InlineAlert>;
  }
  if (!data?.accounts.length) return <InlineAlert>No accounts match these filters.</InlineAlert>;
  return <AccountList accounts={data.accounts} busy={busy} onStatusChange={updateStatus} />;
}

export function Accounts() {
  const directory = useAccountsDirectory();
  const {
    result,
    data,
    filter,
    busy,
    enrollInvalid,
    setEnrollInvalid,
    statusMutation,
    enrollMutation,
    resetFeedback,
    enrollAccount,
    navigate,
    page,
    back,
    next,
  } = directory;
  const sectionRef = useRef<HTMLElement>(null);
  const enrollErrorId = useId();

  if (isDenied(result.error) || isDenied(statusMutation.error) || isDenied(enrollMutation.error)) {
    return (
      <div className={styles.feedback}>
        <InlineAlert tone="error">
          Admin access required. <a href={buildAdminSignInUrl("/accounts")}>Sign in again</a>.
        </InlineAlert>
      </div>
    );
  }

  function move(go: () => void) {
    go();
    sectionRef.current?.focus();
    sectionRef.current?.scrollIntoView?.({ block: "start" });
  }

  return (
    <>
      <div className={styles.header}>
        <div className={layout.heading}>
          <span className={layout.eyebrow}>Admin &nbsp;/&nbsp; 03</span>
          <h1 className={layout.title}>Accounts</h1>
        </div>
        <Button
          className={layout.button}
          variant="outline"
          disabled={busy || result.isFetching}
          onClick={() => {
            resetFeedback();
            result.refetch();
          }}
        >
          {result.isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {data && (
        <div className={styles.totals}>
          <MetricCard
            treatment="ledger"
            label="Active"
            value={data.totals.active}
            detail={<span className={styles.active}>Portal enabled</span>}
          />
          <MetricCard
            treatment="ledger"
            label="Waitlisted"
            value={data.totals.waitlisted}
            detail={<span className={styles.waitlisted}>Pending access</span>}
          />
          <MetricCard
            treatment="ledger"
            label="Inactive"
            value={data.totals.inactive}
            detail={<span className={styles.inactive}>Paused access</span>}
          />
          <MetricCard
            treatment="ledger"
            label="Suspended"
            value={data.totals.suspended}
            detail={<span className={styles.suspended}>Restricted</span>}
            end
          />
        </div>
      )}

      <EnrollAccountCard
        busy={busy}
        enrolling={enrollMutation.isPending}
        errorId={enrollInvalid ? enrollErrorId : undefined}
        onValidityChange={setEnrollInvalid}
        onEnroll={enrollAccount}
      />

      <MutationFeedback
        enrollInvalid={enrollInvalid}
        enrollErrorId={enrollErrorId}
        enrollMutation={enrollMutation}
        statusMutation={statusMutation}
      />

      <section
        className={styles.directory}
        aria-label="SDR accounts"
        tabIndex={-1}
        ref={sectionRef}
      >
        <div className={styles.directoryHeading}>
          <h2 className={layout.serviceTitle}>Directory</h2>
          <Segments<AdminAccountSearch["status"]>
            label="Account status"
            disabled={busy}
            options={[
              { value: "all", label: "All" },
              { value: "active", label: "Active" },
              { value: "waitlisted", label: "Waitlisted" },
              { value: "inactive", label: "Inactive" },
              { value: "suspended", label: "Suspended" },
            ]}
            value={filter.status}
            onChange={(status) => navigate({ ...filter, status, after: 0 })}
          />
        </div>

        <SearchForm filter={filter} busy={busy} apply={navigate} />
        <Results {...directory} />

        <nav className={styles.pagination} aria-label="Account pages">
          <Button variant="outline" disabled={busy || page === 1} onClick={() => move(back)}>
            Previous
          </Button>
          <span aria-live="polite">Page {page}</span>
          <Button variant="outline" disabled={busy || !data?.hasMore} onClick={() => move(next)}>
            Next
          </Button>
        </nav>
      </section>
    </>
  );
}
