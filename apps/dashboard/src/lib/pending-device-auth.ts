import { isDeviceUserCode, normalizeDeviceUserCode } from "@staleco/sdr-api-client/dashboard";

const PENDING_DEVICE_AUTH_KEY = "sdr.dashboard.pendingDeviceAuth.v1";
const PENDING_DEVICE_AUTH_TTL_MS = 15 * 60 * 1000;
const CLOCK_SKEW_MS = 60_000;

export interface PendingDeviceAuth {
  readonly code?: string;
}

export function isDeviceAuthPath(pathname: string): boolean {
  return pathname.replace(/\/+$/, "") === "/auth/device";
}

function readCodeFromSearch(searchStr?: string): string | undefined {
  if (!searchStr) return undefined;
  const raw = new URLSearchParams(searchStr).get("code");
  return raw ? normalizeDeviceUserCode(raw) : undefined;
}

export function savePendingDeviceAuth(
  pathname: string,
  searchStr?: string,
  now = Date.now(),
): void {
  if (!isDeviceAuthPath(pathname)) return;
  try {
    const code = readCodeFromSearch(searchStr);
    const payload = code ? { code, savedAt: now } : { savedAt: now };
    sessionStorage.setItem(PENDING_DEVICE_AUTH_KEY, JSON.stringify(payload));
  } catch {
    // Ignore restricted storage contexts; users can still enter the code on /auth/device.
  }
}

export function consumePendingDeviceAuth(now = Date.now()): PendingDeviceAuth | null {
  try {
    const raw = sessionStorage.getItem(PENDING_DEVICE_AUTH_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_DEVICE_AUTH_KEY);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const savedAt = (parsed as { savedAt?: unknown }).savedAt;
    const code = (parsed as { code?: unknown }).code;
    if (
      typeof savedAt !== "number" ||
      !Number.isFinite(savedAt) ||
      savedAt > now + CLOCK_SKEW_MS ||
      now - savedAt > PENDING_DEVICE_AUTH_TTL_MS
    ) {
      return null;
    }
    if (code !== undefined && !isDeviceUserCode(code)) return null;
    return code ? { code } : {};
  } catch {
    return null;
  }
}
