import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * One-time participant rescue link token.
 *
 * The token is bound to the participant's current `recovery_code_hash` from
 * `participants`, so redeeming it through the deployed `rotate_recovery` RPC
 * swaps that hash and automatically invalidates the link (and all older
 * participant sessions) with no schema changes.
 *
 * Format: `v1.<base64url(JSON{ pid, exp })>.<base64url(HMAC-SHA256)>`
 * HMAC message: `v1|${roomId}|${pid}|${exp}|${recoveryCodeHash}`
 * Keyed with the server-only `PARTICIPANT_RECOVERY_HMAC_KEY`.
 */

export const RESCUE_LINK_TTL_SECONDS = 60 * 60 * 48;

const TOKEN_VERSION = "v1";
const MAX_TOKEN_LENGTH = 1024;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

export interface RescueTokenPayload {
  participantId: string;
  expiresAtSeconds: number;
}

function tokenSignature(
  roomId: string,
  participantId: string,
  expiresAtSeconds: number,
  recoveryCodeHash: string,
  key: string,
): string {
  return createHmac("sha256", key)
    .update(
      `${TOKEN_VERSION}|${roomId}|${participantId}|${expiresAtSeconds}|${recoveryCodeHash}`,
      "utf8",
    )
    .digest("base64url");
}

export function createRescueToken(input: {
  roomId: string;
  participantId: string;
  recoveryCodeHash: string;
  key: string;
  nowMs?: number;
}): string {
  const nowMs = input.nowMs ?? Date.now();
  const expiresAtSeconds = Math.floor(nowMs / 1000) + RESCUE_LINK_TTL_SECONDS;
  const payload = Buffer.from(
    JSON.stringify({ pid: input.participantId, exp: expiresAtSeconds }),
    "utf8",
  ).toString("base64url");
  const signature = tokenSignature(
    input.roomId,
    input.participantId,
    expiresAtSeconds,
    input.recoveryCodeHash,
    input.key,
  );
  return `${TOKEN_VERSION}.${payload}.${signature}`;
}

/** Parses shape only (no signature check — the caller needs the row first). */
export function parseRescueToken(token: unknown): RescueTokenPayload | null {
  if (typeof token !== "string" || token.length < 16 || token.length > MAX_TOKEN_LENGTH) {
    return null;
  }
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [version, payloadPart, signaturePart] = parts as [string, string, string];
  if (version !== TOKEN_VERSION) return null;
  if (!BASE64URL_PATTERN.test(payloadPart) || !BASE64URL_PATTERN.test(signaturePart)) {
    return null;
  }
  let parsed: unknown;
  try {
    const json = Buffer.from(payloadPart, "base64url").toString("utf8");
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const value = parsed as Record<string, unknown>;
  if (typeof value.pid !== "string" || !UUID_PATTERN.test(value.pid)) return null;
  if (typeof value.exp !== "number" || !Number.isInteger(value.exp) || value.exp <= 0) {
    return null;
  }
  return { participantId: value.pid, expiresAtSeconds: value.exp };
}

/** Constant-time signature + expiry check against the participant's current hash. */
export function verifyRescueToken(
  token: string,
  expected: {
    roomId: string;
    participantId: string;
    expiresAtSeconds: number;
    recoveryCodeHash: string;
    key: string;
    nowMs?: number;
  },
): boolean {
  const nowMs = expected.nowMs ?? Date.now();
  if (expected.expiresAtSeconds * 1000 <= nowMs) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const provided = parts[2] as string;
  const expectedSignature = tokenSignature(
    expected.roomId,
    expected.participantId,
    expected.expiresAtSeconds,
    expected.recoveryCodeHash,
    expected.key,
  );
  const left = Buffer.from(provided, "utf8");
  const right = Buffer.from(expectedSignature, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}
