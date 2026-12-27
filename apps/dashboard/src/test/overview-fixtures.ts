import type { OverviewSnapshot } from "../overview/snapshot";

function sampleVolume(totals: number[], start: number) {
  return totals.map((total, i) => {
    const CLI = Math.round(total * 0.54);
    const MCP = Math.round(total * 0.38);
    return {
      label: i === totals.length - 1 ? "Today" : `Dec ${String(start + i).padStart(2, "0")}`,
      values: { CLI, MCP, HTTP: total - CLI - MCP },
    };
  });
}

function volume(active: boolean) {
  const points = sampleVolume(
    [350, 480, 350, 600, 725, 540, 260, 510, 680, 790, 610, 550, 740, 420].map((n) =>
      active ? n : 0,
    ),
    7,
  );
  const compact = points.slice(-7);
  return {
    "30D": { points, compact, maximum: 1000 },
    "7D": { points: compact, compact, maximum: 1000 },
    "24H": { points: points.slice(-1), compact: points.slice(-1), maximum: 500 },
  };
}

const placeholder = "${SDR_API_KEY}";
const apiUrl = "https://sdr.staleco.app";
const endpoint = `${apiUrl}/mcp`;
export const empty: OverviewSnapshot = {
  workspace: "Personal workspace · Free tier",
  keys: [],
  keyLimit: 2,
  keyPolicy: "Keys default to 30-day expiration and are stored only as SHA-256 hashes.",
  quota: { used: 0, limit: 10000, reset: "1st of month · UTC" },
  surfaces: { CLI: 0, MCP: 0, HTTP: 0 },
  requests: 0,
  successRate: null,
  latency: null,
  volume: volume(false),
  connect: {
    command: `sdr health --api-url ${apiUrl} --api-key ${placeholder}`,
    configuration: `{\n  "url": "${endpoint}",\n  "headers": { "Authorization": "Bearer ${placeholder}" }\n}`,
    compactConfiguration: `{\n  "url": "${endpoint}",\n  "headers": { "Authorization":\n    "Bearer ${placeholder}" }\n}`,
  },
};

export const active: OverviewSnapshot = {
  ...empty,
  keyLimit: 5,
  keys: [
    {
      id: "a",
      name: "macbook-go-cli",
      masked: "sdr_test_····4f9a",
      scopes: ["concepts:read", "sdr:read"],
      lastUsed: "2m ago",
      expires: "28d left",
    },
    {
      id: "b",
      name: "claude-code-mcp",
      masked: "sdr_test_····9c2e",
      scopes: ["mcp:connect"],
      lastUsed: "14m ago",
      expires: "12d left",
      expiring: true,
    },
    {
      id: "c",
      name: "ci-readonly-check",
      masked: "sdr_test_····1b7d",
      scopes: ["concepts:read"],
      lastUsed: "3d ago",
      expires: "Never",
    },
  ],
  keyPolicy: "Raw secrets are displayed once at creation and stored only as SHA-256 hashes.",
  quota: { used: 4200, limit: 10000, reset: "Jan 1 · 00:00 UTC" },
  surfaces: { CLI: 54, MCP: 38, HTTP: 8 },
  requests: 14820,
  successRate: 99.98,
  latency: { median: 4, p95: 19 },
  volume: volume(true),
};
