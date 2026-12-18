import "server-only";
import { GROUP_NAME } from "@/lib/group";
import { ServiceError } from "@/lib/types";

export const PARTICIPANT_COOKIE = "cf_participant";
export const ORGANIZER_COOKIE = "cf_organizer";

/** Persistent participant identity: 180 days, survives closing the browser. */
export const PARTICIPANT_SESSION_SECONDS = 60 * 60 * 24 * 180;
/** Organiser studio sessions are deliberately short-lived. */
export const ORGANIZER_SESSION_SECONDS = 60 * 60 * 12;

/**
 * Stable internal identifier for the single group's room row. This is a public
 * identifier (not a credential); automated verification can point the server at
 * an isolated `test-...` room through CHRISTMAS_FRIEND_ROOM_SLUG.
 */
export const DEFAULT_ROOM_SLUG = "aliyan-maar-and-aliyathikal";

function readEnv(name: string): string | null {
  const value = process.env[name];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function requireLongEnv(name: string, minLength: number): string {
  const value = readEnv(name);
  if (!value || value.length < minLength) {
    throw new ServiceError(
      "NOT_CONFIGURED",
      "This part of the site isn’t configured yet. Please ask the organiser to check the server settings.",
    );
  }
  return value;
}

export function getRecoveryKey(): string {
  return requireLongEnv("PARTICIPANT_RECOVERY_HMAC_KEY", 24);
}

export function getRateLimitSalt(): string {
  return requireLongEnv("RATE_LIMIT_SALT", 12);
}

/** Server-only signing key for the organiser session cookie. */
export function getSessionSecret(): string {
  return requireLongEnv("SESSION_SECRET", 32);
}

/** Server-only Supabase project URL. Never exposed to the browser. */
export function getSupabaseUrl(): string {
  const value = readEnv("SUPABASE_URL");
  if (!value || !/^https:\/\/[^\s]+$/i.test(value)) {
    throw new ServiceError(
      "NOT_CONFIGURED",
      "This part of the site isn’t configured yet. Please ask the organiser to check the server settings.",
    );
  }
  return value;
}

/** Server-only Supabase secret key. Must never be imported into client code. */
export function getSupabaseSecretKey(): string {
  const value = readEnv("SUPABASE_SECRET_KEY");
  if (!value || value.length < 20 || value.startsWith("replace-with") || value.startsWith("PASTE_")) {
    throw new ServiceError(
      "NOT_CONFIGURED",
      "This part of the site isn’t configured yet. Please ask the organiser to check the server settings.",
    );
  }
  return value;
}

/** Returns null when organiser access is not configured — never a default passphrase. */
export function getOrganizerPassphrase(): string | null {
  const value = readEnv("ORGANIZER_PASSPHRASE");
  // Shortest allowed is 8 characters so an operator-chosen passphrase is never
  // silently treated as "not configured". Still refuses trivially short values.
  if (!value || value.length < 8) return null;
  return value;
}

/**
 * Room slug for this server instance. Defaults to the single group's room; the
 * optional override exists only so automated verification can run against an
 * isolated `test-...` room without ever touching the real group.
 */
export function getRoomSlug(): string {
  const override = readEnv("CHRISTMAS_FRIEND_ROOM_SLUG");
  if (override && /^[a-z0-9-]{1,80}$/.test(override)) return override;
  return DEFAULT_ROOM_SLUG;
}

export function getGroupName(): string {
  return GROUP_NAME;
}
