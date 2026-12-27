import { createFileRoute } from "@tanstack/react-router";
import {
  AudienceBand,
  AudienceCodePlate,
  AudienceHero,
  HeroHeavy,
  HeroSerif,
  KeyValueList,
  ScopeChipRow,
  SpecStrip,
  WorkflowStepGrid,
} from "../components/AudiencePage";
import { useMarketingInteraction } from "../components/MarketingAnalytics";

export const Route = createFileRoute("/developers")({
  component: DevelopersPage,
});

const CLI_SNIPPET = `$ sdr browse
$ sdr get hash-table --lang typescript
$ sdr compare heap array
$ sdr recommend --constraint low-latency-reads
$ sdr arch get cache-aside --json`;

const CLI_COPY_TEXT = `sdr browse
sdr get hash-table --lang typescript
sdr compare heap array
sdr recommend --constraint low-latency-reads
sdr arch get cache-aside --json`;

const CLI_SPECS = [
  {
    heading: "EMBEDDED CATALOG",
    body: "Data structures, algorithms, architecture patterns, and constraint-weighted recommendations that grow with each release.",
    tone: "mint",
  },
  {
    heading: "RUNNABLE EXAMPLES",
    body: "Executable TypeScript, Python, and Go snippets verified against expected output.",
    tone: "mint",
  },
  {
    heading: "SCRIPT & TTY MODES",
    body: "Browse interactively in a TUI or emit clean unstyled JSON on stdout for shell pipelines.",
    tone: "mint",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "STEP 01",
    command: "sdr init",
    description:
      "Capture workload constraints, target latencies, and repo signals in a structured design brief.",
    tone: "gold",
  },
  {
    step: "STEP 02",
    command: "sdr design",
    description:
      "Score catalog alternatives against your constraints, capacity math, and prior workspace precedents.",
    tone: "gold",
  },
  {
    step: "STEP 03",
    command: "sdr generate",
    description:
      "Generate validated SDR Markdown and sync immutable revisions with your hosted workspace.",
    tone: "gold",
  },
  {
    step: "STEP 04",
    command: "sdr audit",
    description:
      "Verify canonical docs layout, frontmatter, catalog references, and required sections in CI.",
    tone: "gold",
  },
] as const;

const API_SCOPES = [
  { label: "concepts:read", tone: "mint" },
  { label: "sdr:read", tone: "pink" },
  { label: "sdr:write", tone: "gold" },
] as const;

const HTTP_SNIPPET = `curl -H "Authorization: Bearer \${SDR_API_KEY}" \\
  "https://sdr.staleco.app/api/v1/concepts/hash-table?lang=typescript"`;

const API_GUARANTEES = [
  {
    label: "FREE PILOT ALLOWANCE",
    value: "10,000 req / UTC month · 30 req / min · 2 active keys",
  },
  {
    label: "KEY HYGIENE",
    value: "One-time secret reveal · SHA-256 hashed at rest · instant revocation",
  },
  {
    label: "DISCOVERY",
    value: "Versioned /api/v1/* JSON envelopes + OpenAPI specification",
  },
] as const;

export function DevelopersPage() {
  const track = useMarketingInteraction();
  return (
    <>
      <AudienceHero
        tone="mint"
        eyebrow="( S — D — R ) · FOR DEVELOPERS · CLI · WORKFLOW · API"
        mobileEyebrow="( S — D — R ) · FOR DEVELOPERS"
        heading={
          <>
            <span>
              <HeroSerif>INFORMED</HeroSerif> <HeroHeavy>ENGINEERING</HeroHeavy>
            </span>
            <span>
              <HeroSerif>DECISIONS</HeroSerif> <HeroHeavy>IN YOUR WORKFLOW.</HeroHeavy>
            </span>
          </>
        }
        lead="Explore data structures, algorithms, and systems architecture patterns through explicit trade-offs and verified TypeScript, Python, and Go examples — offline in your terminal or via authenticated HTTP."
        onJoinWaitlist={() => track?.({ name: "waitlist_cta_clicked", placement: "hero" })}
      />

      <AudienceBand
        index="01"
        kicker="OFFLINE CLI"
        tone="mint"
        title="Offline-First Go + Charm CLI"
        summary="An embedded reference catalog compiled directly into a fast native binary. No network calls or hosted account needed for local lookups."
      >
        <AudienceCodePlate
          label="TERMINAL · EMBEDDED CATALOG"
          badge="OFFLINE · ZERO QUOTA"
          tone="mint"
          code={CLI_SNIPPET}
          copyText={CLI_COPY_TEXT}
        />
        <SpecStrip items={CLI_SPECS} />
      </AudienceBand>

      <AudienceBand
        index="02"
        kicker="RECORD WORKFLOW"
        tone="gold"
        title="System Design Records in Git"
        summary="Move from a structured problem brief to validated, precedent-backed System Design Records checked offline or in CI."
      >
        <WorkflowStepGrid steps={WORKFLOW_STEPS} />
      </AudienceBand>

      <AudienceBand
        index="03"
        kicker="HOSTED API"
        tone="pink"
        title="Versioned HTTP API"
        summary="Query the live catalog and hosted SDR workspace from apps or CI over /api/v1/* with scoped API keys and shared monthly quotas."
      >
        <ScopeChipRow chips={API_SCOPES} />
        <AudienceCodePlate
          label="HTTP · GET /API/V1/CONCEPTS/:SLUG"
          badge="BEARER / X-API-KEY"
          tone="pink"
          code={HTTP_SNIPPET}
        />
        <KeyValueList rows={API_GUARANTEES} />
      </AudienceBand>
    </>
  );
}
