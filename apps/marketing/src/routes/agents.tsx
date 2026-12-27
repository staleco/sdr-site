import { McpContextBridge } from "@staleco/sdr-components/marketing";
import { createFileRoute } from "@tanstack/react-router";
import {
  AudienceBand,
  AudienceCodePlate,
  AudienceHero,
  BandNote,
  HeroHeavy,
  HeroSerif,
  ScopeChipRow,
  SpecStrip,
  ToolGroupCard,
  ToolGroupGrid,
} from "../components/AudiencePage";
import { useMarketingInteraction } from "../components/MarketingAnalytics";

export const Route = createFileRoute("/agents")({
  component: AgentsPage,
});

const MCP_SCOPES = [
  { label: "mcp:connect", tone: "pink" },
  { label: "sdr:read", tone: "mint" },
  { label: "sdr:write", tone: "gold" },
] as const;

const MCP_CONFIG_SNIPPET = `{
  "mcpServers": {
    "sdr": {
      "url": "https://sdr.staleco.app/mcp",
      "headers": { "Authorization": "Bearer \${SDR_API_KEY}" }
    }
  }
}`;

const CATALOG_TOOLS = [
  {
    name: "search_catalog",
    summary: "Ranked search across concepts, patterns, and variants",
  },
  {
    name: "get_concept / get_code_example",
    summary: "Complexity, trade-offs, and runnable TS, Python & Go code",
  },
  {
    name: "compare_concepts / compare_architectures",
    summary: "Side-by-side failure modes, costs, and fit criteria",
  },
  {
    name: "recommend",
    summary: "Constraint-weighted ranking for a stated goal",
  },
] as const;

const WORKSPACE_TOOLS = [
  {
    name: "analyze_design",
    summary: "Ground a structured brief against catalog & precedents",
  },
  {
    name: "generate_sdr",
    summary: "Author and store a validated, versioned SDR revision",
  },
  {
    name: "validate_sdr",
    summary: "Check frontmatter, catalog refs, and trade-off tables",
  },
  {
    name: "list_sdrs / search_sdrs / get_sdr",
    summary: "Full-text precedent retrieval and revision history",
  },
] as const;

const GUARDRAILS = [
  {
    heading: "LEAST PRIVILEGE",
    body: "Mint a dedicated mcp:connect key per editor or CI agent — keep sdr:write separate and revoke anytime.",
    tone: "gold",
  },
  {
    heading: "QUOTA HEADERS",
    body: "Every response returns SDR-Account-Minute-* and SDR-Account-Month-* balances plus Retry-After on 429.",
    tone: "gold",
  },
  {
    heading: "CALLER-OWNED RAG",
    body: "Gather local repo context in your agent harness and call SDR for grounded analysis, precedent search, and validation.",
    tone: "gold",
  },
] as const;

export function AgentsPage() {
  const track = useMarketingInteraction();
  return (
    <>
      <AudienceHero
        tone="pink"
        eyebrow="( S — D — R ) · FOR AI AGENTS · MCP · TOOLS · GUARDRAILS"
        mobileEyebrow="( S — D — R ) · FOR AI AGENTS"
        heading={
          <>
            <span>
              <HeroSerif>GROUNDED</HeroSerif> <HeroHeavy>DESIGN CONTEXT</HeroHeavy>
            </span>
            <span>
              <HeroSerif>FOR</HeroSerif> <HeroHeavy>CODING AGENTS.</HeroHeavy>
            </span>
          </>
        }
        lead="Connect Claude, Cursor, Codex, or custom agent harnesses over MCP so agents query verified complexity, weigh explicit trade-offs, and author System Design Records instead of guessing."
        motif={<McpContextBridge />}
        onJoinWaitlist={() => track?.({ name: "waitlist_cta_clicked", placement: "hero" })}
      />

      <AudienceBand
        index="01"
        kicker="MCP TRANSPORT"
        tone="pink"
        title="Scoped MCP Server"
        summary="Connect over hosted HTTP JSON-RPC with least-privilege keys, or run local stdio from checkout with zero hosted quota."
      >
        <ScopeChipRow chips={MCP_SCOPES} />
        <AudienceCodePlate
          label="MCP CLIENT CONFIGURATION · REMOTE HTTP"
          badge="POST /MCP · JSON-RPC 2.0"
          tone="pink"
          code={MCP_CONFIG_SNIPPET}
        />
        <BandNote>
          Prefer offline or zero-quota local sessions? Run <code>pnpm mcp</code> from checkout over
          stdio — stdout stays strictly reserved for JSON-RPC 2.0 frames.
        </BandNote>
      </AudienceBand>

      <AudienceBand
        index="02"
        kicker="TOOL SURFACE"
        tone="mint"
        title="Structured Agent Tools"
        summary="Deterministic lookup, comparison, constraint ranking, and account-scoped SDR authoring tools — with zero hallucinated tables."
      >
        <ToolGroupGrid>
          <ToolGroupCard
            scopeLabel="SCOPE · MCP:CONNECT"
            title="Catalog & Recommendations"
            tone="mint"
            tools={CATALOG_TOOLS}
          />
          <ToolGroupCard
            scopeLabel="SCOPE · SDR:READ / SDR:WRITE"
            title="Hosted SDR Workspace"
            tone="pink"
            tools={WORKSPACE_TOOLS}
          />
        </ToolGroupGrid>
      </AudienceBand>

      <AudienceBand
        index="03"
        kicker="GUARDRAILS"
        tone="gold"
        title="Built for Autonomous Loops"
        summary="Keep agent credentials isolated, respect explicit quota headers, and fall back offline without breaking developer flow."
      >
        <SpecStrip items={GUARDRAILS} />
      </AudienceBand>
    </>
  );
}
