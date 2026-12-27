import { type SessionAuthObject, createClerkClient } from "@clerk/backend";
import { credentialsOnly } from "./credentials";

export interface ClerkBindings {
  CLERK_SECRET_KEY?: string;
  CLERK_PUBLISHABLE_KEY?: string;
  CLERK_ISSUER?: string;
}

interface Application {
  app: "dashboard" | "admin";
  origin: string | undefined;
}

const localOrigins = {
  dashboard: ["http://localhost:5175", "http://127.0.0.1:5175"],
  admin: ["http://localhost:5176", "http://127.0.0.1:5176"],
} as const;

function isLocalOrigin(app: Application["app"], value?: string): value is string {
  return value !== undefined && (localOrigins[app] as readonly string[]).includes(value);
}

function isHttpsOrigin(value?: string): value is string {
  if (!value || value.length > 255 || !value.startsWith("https://")) return false;
  const url = new URL(value);
  return (
    url.origin === value &&
    url.hostname.includes(".") &&
    url.hostname.split(".").every((label) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  );
}

function trustedConfig(env: ClerkBindings, { app, origin }: Application) {
  const { CLERK_ISSUER: issuer, CLERK_SECRET_KEY: secretKey, CLERK_PUBLISHABLE_KEY: key } = env;
  const local = isLocalOrigin(app, origin);
  if (!isHttpsOrigin(issuer) || (!local && !isHttpsOrigin(origin))) {
    return null;
  }
  // This integration uses Clerk's direct Frontend API host, without a proxy or satellite.
  const mode = secretKey?.match(/^sk_(test|live)_\S+$/)?.[1];
  if (!mode || !key || (local && mode !== "test")) return null;
  const expected = `pk_${mode}_${btoa(`${issuer.slice("https://".length)}$`)}`;
  if (key !== expected && key !== expected.replace(/=+$/, "")) return null;
  return { issuer, origin: origin as string, secretKey, publishableKey: key };
}

const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseVerifiedEmail(claims: SessionAuthObject["sessionClaims"]): string | undefined {
  if (claims?.email_verified !== true || typeof claims.email !== "string") {
    return undefined;
  }
  const normalized = claims.email.trim().toLowerCase();
  if (normalized.length > 254 || !SIMPLE_EMAIL_PATTERN.test(normalized)) {
    return undefined;
  }
  return normalized;
}

function verifiedUser(auth: SessionAuthObject, issuer: string, origin: string) {
  const { userId, sessionId, sessionStatus, sessionClaims } = auth;
  // Clerk may omit sts. If present, only an active session can proceed.
  if (
    typeof userId !== "string" ||
    !/^\S+$/.test(userId) ||
    typeof sessionId !== "string" ||
    !/^\S+$/.test(sessionId) ||
    sessionClaims?.sub !== userId ||
    sessionClaims.sid !== sessionId ||
    sessionClaims.iss !== issuer ||
    sessionClaims.azp !== origin ||
    (sessionStatus !== null && sessionStatus !== "active") ||
    (sessionClaims.sts !== undefined && sessionClaims.sts !== "active")
  ) {
    return null;
  }
  const verifiedEmail = parseVerifiedEmail(sessionClaims);
  return verifiedEmail ? { userId, verifiedEmail } : { userId };
}

export async function verifyClerkSession(request: Request, env: ClerkBindings, app: Application) {
  try {
    const config = trustedConfig(env, app);
    if (!config || new URL(request.url).origin !== config.origin) return null;
    const credentials = credentialsOnly(request);
    if (!credentials) return null;

    const { secretKey, publishableKey, issuer, origin } = config;
    const clerk = createClerkClient({ secretKey, publishableKey, telemetry: { disabled: true } });
    const state = await clerk.authenticateRequest(credentials, {
      acceptsToken: "session_token",
      issuer,
      authorizedParties: [origin],
    });
    if (
      state.status !== "signed-in" ||
      !state.isAuthenticated ||
      state.tokenType !== "session_token"
    ) {
      return null;
    }
    return verifiedUser(state.toAuth(), issuer, origin);
  } catch {
    // Configuration, credentials and provider errors must not reach logs or responses.
    return null;
  }
}
