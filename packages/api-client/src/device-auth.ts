import type {
  ApiKeyScope,
  ApproveDeviceAuthRequest,
  ApproveDeviceAuthResponse,
  DeviceAuthSessionResponse,
  DeviceAuthStatus,
} from "./types";

export const DEVICE_AUTH_STATUSES: readonly DeviceAuthStatus[] = [
  "pending",
  "approved",
  "denied",
  "consumed",
];

const DEVICE_USER_CODE_PATTERN = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const DEVICE_CODE_COMPACT_PATTERN = /^[A-Z0-9]{8}$/;

function isRecord(value: unknown, exactKeys?: number): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return exactKeys === undefined || Object.keys(value).length === exactKeys;
}

function isBoundedText(value: unknown, min: number, max: number): value is string {
  return (
    typeof value === "string" &&
    value.length >= min &&
    value.length <= max &&
    !/[\r\n\0]/.test(value)
  );
}

const VALID_SCOPES: readonly string[] = ["concepts:read", "mcp:connect", "sdr:read", "sdr:write"];
const VALID_EXPIRATIONS: readonly string[] = ["30d", "90d", "180d", "366d", "never"];

function isScopeList(value: unknown): value is ApiKeyScope[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > VALID_SCOPES.length) {
    return false;
  }
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || !VALID_SCOPES.includes(item) || seen.has(item)) return false;
    seen.add(item);
  }
  return true;
}

export function normalizeDeviceUserCode(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 32 || /[\r\n\0]/.test(value)) return undefined;
  const compact = value.replace(/[\s-]+/g, "").toUpperCase();
  if (!DEVICE_CODE_COMPACT_PATTERN.test(compact)) return undefined;
  return `${compact.slice(0, 4)}-${compact.slice(4)}`;
}

export function isDeviceUserCode(value: unknown): value is string {
  return typeof value === "string" && DEVICE_USER_CODE_PATTERN.test(value);
}

export function isDeviceAuthStatus(value: unknown): value is DeviceAuthStatus {
  return typeof value === "string" && (DEVICE_AUTH_STATUSES as readonly string[]).includes(value);
}

export function isDeviceAuthSessionResponse(value: unknown): value is DeviceAuthSessionResponse {
  return (
    isRecord(value, 5) &&
    isDeviceUserCode(value.userCode) &&
    isBoundedText(value.clientName, 1, 64) &&
    value.clientName.trim().length >= 1 &&
    isScopeList(value.requestedScopes) &&
    isDeviceAuthStatus(value.status) &&
    isBoundedText(value.expiresAt, 1, 64)
  );
}

export function isApproveDeviceAuthRequest(value: unknown): value is ApproveDeviceAuthRequest {
  return (
    isRecord(value, 3) &&
    isBoundedText(value.name, 1, 64) &&
    value.name.trim().length >= 1 &&
    isScopeList(value.scopes) &&
    typeof value.expiration === "string" &&
    VALID_EXPIRATIONS.includes(value.expiration)
  );
}

export function isApproveDeviceAuthResponse(value: unknown): value is ApproveDeviceAuthResponse {
  return isRecord(value, 2) && isDeviceUserCode(value.userCode) && value.status === "approved";
}
