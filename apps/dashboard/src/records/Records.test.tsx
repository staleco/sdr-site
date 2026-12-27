// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardApp } from "../DashboardApp";

const clerk = vi.hoisted(() => ({
  auth: { isLoaded: true, isSignedIn: true, sessionId: "session_rec", userId: "user_rec" },
  signOut: vi.fn(),
  sessions: vi.fn(),
}));
vi.mock("@clerk/clerk-react", () => ({
  useAuth: () => clerk.auth,
  useUser: () => ({
    user: {
      id: clerk.auth.userId,
      fullName: "Taylor Engineer",
      primaryEmailAddress: { emailAddress: "taylor@example.com" },
      externalAccounts: [],
      getSessions: clerk.sessions,
    },
  }),
  useReverification: (fn: unknown) => fn,
  useClerk: () => ({ signOut: clerk.signOut }),
}));

const fetchMock = vi.fn<typeof fetch>();

const activeMe = () =>
  Response.json({
    data: {
      userId: "user_rec",
      account: {
        status: "active",
        tier: "free",
        limits: { maxActiveKeys: 2, requestsPerDay: 10000 },
      },
    },
  });

const recordSummary = {
  sdrId: "sdr_0001_cache",
  number: "0001",
  slug: "cache-aside-sessions",
  title: "Cache-aside session store",
  status: "Implemented",
  decision: "Use Redis cache-aside with 5m TTL",
  catalogRefs: ["cache-aside"],
  revision: 2,
  lastReviewed: "2026-12-20",
  createdAt: "2026-12-18T00:00:00Z",
  updatedAt: "2026-12-20T10:00:00Z",
};

const recordDetail = {
  record: {
    ...recordSummary,
    markdown:
      "---\nsdr_id: sdr_0001_cache\n---\n\n# Cache-aside session store\n\n## Decision\nUse **Redis** cache-aside for low-latency reads.\n\n| Option | Latency |\n| --- | --- |\n| Redis | 2ms |\n",
  },
  revisions: [
    {
      sdrId: recordSummary.sdrId,
      revision: 1,
      mode: "deterministic",
      status: "Proposed",
      markdown: "# Cache-aside session store\n\nInitial proposal.",
      createdAt: "2026-12-18T00:00:00Z",
    },
    {
      sdrId: recordSummary.sdrId,
      revision: 2,
      mode: "manual",
      status: "Implemented",
      markdown: "# Cache-aside session store\n\n## Decision\nUse Redis cache-aside.",
      createdAt: "2026-12-20T10:00:00Z",
    },
  ],
  evidence: [
    {
      evidenceId: "ev_1",
      sdrId: recordSummary.sdrId,
      revision: 2,
      sourceTool: "k6",
      recordedAt: "2026-12-20T09:00:00Z",
      environment: "staging-us-east",
      resolvedMarkers: 2,
      createdAt: "2026-12-20T09:05:00Z",
    },
  ],
  reviews: [
    {
      reviewId: "rev_1",
      sdrId: recordSummary.sdrId,
      revision: 2,
      authorLabel: "Alex",
      status: "approved",
      body: "Latency budget verified.",
      createdAt: "2026-12-20T10:05:00Z",
    },
  ],
};

const diffResponse = {
  sdrId: recordSummary.sdrId,
  fromRevision: 1,
  toRevision: 2,
  frontmatter: [{ field: "status", before: "Proposed", after: "Implemented" }],
  sections: [
    {
      heading: "Decision",
      status: "added",
      addedLines: 1,
      removedLines: 0,
      hunks: [
        {
          oldStart: 0,
          oldCount: 0,
          newStart: 1,
          newCount: 1,
          lines: [{ kind: "add", newLine: 1, text: "Use Redis cache-aside." }],
        },
      ],
    },
  ],
  summary: {
    unchanged: false,
    frontmatterChanges: 1,
    addedSections: 1,
    removedSections: 0,
    modifiedSections: 0,
    unchangedSections: 0,
    addedLines: 1,
    removedLines: 0,
  },
};

const identicalDiffResponse = {
  sdrId: recordSummary.sdrId,
  fromRevision: 2,
  toRevision: 2,
  frontmatter: [],
  sections: [],
  summary: {
    unchanged: true,
    frontmatterChanges: 0,
    addedSections: 0,
    removedSections: 0,
    modifiedSections: 0,
    unchangedSections: 2,
    addedLines: 0,
    removedLines: 0,
  },
};

beforeEach(() => {
  clerk.auth = { isLoaded: true, isSignedIn: true, sessionId: "session_rec", userId: "user_rec" };
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubEnv("VITE_ACCOUNTS_URL", "https://auth.staleco.com");
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
});

afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("Dashboard Records workspace", () => {
  it(
    "lists, searches, inspects Markdown, diffs revisions, posts a review, and deletes a record",
    { timeout: 10_000 },
    async () => {
      let deleted = false;
      const reviews = [...recordDetail.reviews];

      fetchMock.mockImplementation(async (input, init) => {
        const url = String(input);
        if (url === "/api/me") return activeMe();
        if (url.startsWith("/api/records/search?")) {
          return Response.json({
            data: {
              query: "redis",
              count: deleted ? 0 : 1,
              matches: deleted
                ? []
                : [
                    {
                      sdrId: recordSummary.sdrId,
                      number: recordSummary.number,
                      slug: recordSummary.slug,
                      title: recordSummary.title,
                      status: recordSummary.status,
                      decision: recordSummary.decision,
                      catalogRefs: recordSummary.catalogRefs,
                      revision: recordSummary.revision,
                      lastReviewed: recordSummary.lastReviewed,
                      updatedAt: recordSummary.updatedAt,
                      score: 1,
                      matchedTerms: ["redis"],
                    },
                  ],
            },
          });
        }
        if (url.startsWith("/api/records/sdr_0001_cache/diff")) {
          const params = new URL(url, "https://dashboard.example").searchParams;
          const isIdentical = params.get("from") === "2" && params.get("to") === "2";
          return Response.json({ data: isIdentical ? identicalDiffResponse : diffResponse });
        }
        if (url === "/api/records/sdr_0001_cache/reviews" && init?.method === "POST") {
          const payload = JSON.parse(String(init.body));
          const created = {
            reviewId: "rev_2",
            sdrId: recordSummary.sdrId,
            revision: 2,
            authorLabel: payload.authorLabel ?? "Taylor Engineer",
            status: payload.status ?? "comment",
            body: payload.body,
            createdAt: "2026-12-27T12:00:00Z",
          };
          reviews.unshift(created);
          return Response.json({ data: created }, { status: 201 });
        }
        if (url === "/api/records/sdr_0001_cache" && init?.method === "DELETE") {
          deleted = true;
          return Response.json({ data: { ok: true } });
        }
        if (url === "/api/records/sdr_0001_cache") {
          return Response.json({ data: { ...recordDetail, reviews: [...reviews] } });
        }
        if (url.startsWith("/api/records")) {
          return Response.json({
            data: {
              count: deleted ? 0 : 1,
              total: deleted ? 0 : 1,
              records: deleted ? [] : [recordSummary],
            },
          });
        }
        return new Response(null, { status: 404 });
      });

      history.replaceState(null, "", "/records");
      render(<DashboardApp />);

      expect(await screen.findByText("Cache-aside session store")).toBeVisible();

      fireEvent.click(screen.getByRole("radio", { name: "Implemented" }));
      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          "/api/records?status=Implemented&limit=100",
          expect.anything(),
        ),
      );

      fireEvent.change(screen.getByRole("searchbox", { name: "Search records" }), {
        target: { value: "redis" },
      });
      expect(await screen.findByText(/Matched: redis/)).toBeVisible();

      fireEvent.click(screen.getByRole("link", { name: /Cache-aside session store/i }));
      expect(await screen.findByText(/Use Redis cache-aside with 5m TTL/)).toBeVisible();
      expect(screen.getByText("2ms")).toBeVisible();

      fireEvent.click(screen.getByRole("button", { name: "View raw .md" }));
      expect(screen.getByText(/sdr_id: sdr_0001_cache/)).toBeVisible();

      fireEvent.click(screen.getByRole("radio", { name: /Revisions & Diff/i }));
      expect(await screen.findByText(/\+1 \/ -0 lines/)).toBeVisible();
      expect(screen.getByText(/\+ Use Redis cache-aside\./)).toBeVisible();

      fireEvent.change(screen.getByLabelText("From revision"), { target: { value: "2" } });
      expect(await screen.findByText("No differences between selected revisions.")).toBeVisible();

      fireEvent.click(screen.getByRole("radio", { name: /Reviews & Evidence/i }));
      expect(await screen.findByText("Latency budget verified.")).toBeVisible();
      expect(screen.getByText(/staging-us-east/)).toBeVisible();

      fireEvent.change(screen.getByLabelText(/Review note for Rev 2/i), {
        target: { value: "Confirmed TTL matches session policy." },
      });
      fireEvent.click(screen.getByRole("button", { name: "Post Review" }));
      expect(await screen.findByText("Confirmed TTL matches session policy.")).toBeVisible();

      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
      const dialog = screen.getByRole("dialog");
      fireEvent.click(within(dialog).getByRole("button", { name: "Delete record" }));
      expect(await screen.findByText("No stored System Design Records yet")).toBeVisible();
    },
  );
});
