export const bffKeys = {
  health: () => ["bff", "health"] as const,
};

export const accountKeys = {
  all: () => ["account"] as const,
  me: (sessionId: string) => [...accountKeys.all(), "me", sessionId] as const,
  sessions: (sessionId: string) => [...accountKeys.all(), "devices", sessionId] as const,
};

export const apiKeyKeys = {
  all: () => ["api-keys"] as const,
  list: (sessionId: string) => [...apiKeyKeys.all(), "list", sessionId] as const,
};

export const usageKeys = {
  all: () => ["usage"] as const,
  summary: (sessionId: string, range: string) =>
    [...usageKeys.all(), "summary", sessionId, range] as const,
};

export const deviceAuthKeys = {
  all: () => ["device-auth"] as const,
  session: (sessionId: string, userCode: string) =>
    [...deviceAuthKeys.all(), "session", sessionId, userCode] as const,
};

export const recordKeys = {
  all: () => ["records"] as const,
  list: (sessionId: string, status?: string) =>
    [...recordKeys.all(), "list", sessionId, status ?? "all"] as const,
  search: (sessionId: string, q: string, status?: string) =>
    [...recordKeys.all(), "search", sessionId, q, status ?? "all"] as const,
  detail: (sessionId: string, sdrId: string) =>
    [...recordKeys.all(), "detail", sessionId, sdrId] as const,
  diff: (sessionId: string, sdrId: string, from?: number, to?: number) =>
    [...recordKeys.all(), "diff", sessionId, sdrId, from ?? "auto", to ?? "auto"] as const,
};
