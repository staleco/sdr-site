import type { CreatedKey, KeyDraft, KeySnapshot } from "../keys/model";
import { active } from "./overview-fixtures";

export const inventory: KeySnapshot = {
  rows: [
    ...active.keys.map((key, index) => ({
      ...key,
      created: ["Dec 18, 2026", "Dec 02, 2026", "Nov 15, 2026"][index] ?? "—",
    })),
    {
      id: "d",
      name: "old-laptop-cli",
      masked: "sdr_test_····8a10",
      scopes: ["concepts:read"],
      created: "Sep 04, 2026",
      lastUsed: "10d ago",
      ended: "revoked",
      expires: "Revoked Dec 10",
    },
    {
      id: "e",
      name: "cursor-trial-mcp",
      masked: "sdr_test_····2c4f",
      scopes: ["mcp:connect"],
      created: "Nov 01, 2026",
      lastUsed: "19d ago",
      ended: "expired",
      expires: "Expired Dec 01",
    },
  ],
  limit: active.keyLimit,
  defaultExpiry: "30d",
  expirations: [
    { value: "30d", label: "30 days", preview: "Jan 19, 2027" },
    { value: "90d", label: "90 days", preview: "Mar 20, 2027" },
    { value: "180d", label: "180 days", preview: "Jun 18, 2027" },
    { value: "366d", label: "366 days", preview: "Dec 21, 2027" },
    { value: "Never", label: "Never", preview: "No expiration" },
  ],
  scopes: [
    {
      value: "concepts:read",
      description: "Read catalog concepts, architectures, search, and recommendations.",
    },
    { value: "mcp:connect", description: "Connect AI coding agents to the SDR MCP server." },
    { value: "sdr:read", description: "Analyze, validate, and read System Design Records." },
    { value: "sdr:write", description: "Create, update, and delete System Design Records." },
  ],
  securityNote: active.keyPolicy,
  connect: active.connect,
};

export function sampleKey({ name, scopes, expiration }: KeyDraft): CreatedKey {
  const date = inventory.expirations.find((option) => option.value === expiration)?.preview;
  return {
    secret: "sdr_test_example_only_not_a_real_key_034a",
    key: {
      name,
      scopes,
      masked: "sdr_test_····034a",
      expires: expiration === "Never" ? "Never expires" : `Expires ${date} (${expiration})`,
    },
  };
}
