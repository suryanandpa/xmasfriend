import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export const RECOVERY_CODE_LENGTH = 16;
/** Unambiguous alphabet (no 0/O, 1/I/L) — 31 symbols, 16 chars ≈ 79 bits of entropy. */
const RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Constant-time comparison of two hex strings. */
export function safeEqualHex(a: string, b: string): boolean {
  if (!/^[0-9a-f]+$/i.test(a) || !/^[0-9a-f]+$/i.test(b)) return false;
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Constant-time comparison of two arbitrary strings without leaking length. */
export function safeEqualText(a: string, b: string): boolean {
  return safeEqualHex(sha256(a), sha256(b));
}

export function generateRecoveryCode(): string {
  let code = "";
  for (let index = 0; index < RECOVERY_CODE_LENGTH; index += 1) {
    code += RECOVERY_ALPHABET[randomInt(0, RECOVERY_ALPHABET.length)];
  }
  return code;
}

export function formatRecoveryCode(code: string): string {
  return code.replace(/(.{4})/g, "$1-").replace(/-$/, "");
}

/** Accepts lowercase, spaces, or missing dashes; returns null unless valid. */
export function normaliseRecoveryCode(input: string): string | null {
  const cleaned = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length !== RECOVERY_CODE_LENGTH) return null;
  for (const character of cleaned) {
    if (!RECOVERY_ALPHABET.includes(character)) return null;
  }
  return cleaned;
}

/** Keyed hash (HMAC-SHA256) of a normalised recovery code. Only this is stored. */
export function hashRecoveryCode(normalisedCode: string, key: string): string {
  return createHmac("sha256", key).update(`recovery:v1:${normalisedCode}`, "utf8").digest("hex");
}

/* --------------------------- Organiser cookie token -------------------------- */

/**
 * Organiser session cookie format:
 *   v1.<sessionId>.<expiresAtEpochSeconds>.<hmacSha256Hex>
 *
 * The HMAC covers the version, session id and expiry using SESSION_SECRET, so
 * the cookie cannot be forged or extended. The session id itself is stored
 * server-side only as SHA-256(sessionId) in organizer_sessions so logout can
 * revoke it before its expiry.
 */
const ORGANIZER_TOKEN_VERSION = "v1";
const ORGANIZER_TOKEN_CONTEXT = "organizer-session:v1";

export interface OrganizerTokenPayload {
  sessionId: string;
  expiresAtSeconds: number;
}

function organizerTokenSignature(payload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${ORGANIZER_TOKEN_CONTEXT}:${payload}`, "utf8")
    .digest("hex");
}

export function signOrganizerToken(
  sessionId: string,
  expiresAtSeconds: number,
  secret: string,
): string {
  const payload = `${ORGANIZER_TOKEN_VERSION}.${sessionId}.${expiresAtSeconds}`;
  return `${payload}.${organizerTokenSignature(payload, secret)}`;
}

/** Verifies format, expiry and signature (constant-time). Returns null on any failure. */
export function verifyOrganizerToken(
  token: string,
  secret: string,
  nowMs = Date.now(),
): OrganizerTokenPayload | null {
  if (typeof token !== "string" || token.length < 20 || token.length > 512) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const version = parts[0] as string;
  const sessionId = parts[1] as string;
  const expiresRaw = parts[2] as string;
  const signature = parts[3] as string;

  if (version !== ORGANIZER_TOKEN_VERSION) return null;
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(sessionId)) return null;
  if (!/^[0-9]{1,12}$/.test(expiresRaw)) return null;
  if (!/^[0-9a-f]{64}$/i.test(signature)) return null;

  const expiresAtSeconds = Number(expiresRaw);
  if (!Number.isFinite(expiresAtSeconds) || expiresAtSeconds * 1000 <= nowMs) return null;

  const payload = `${version}.${sessionId}.${expiresRaw}`;
  const expected = organizerTokenSignature(payload, secret);
  if (!safeEqualHex(signature, expected)) return null;

  return { sessionId, expiresAtSeconds };
}
