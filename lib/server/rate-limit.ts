import "server-only";
import { createHash } from "node:crypto";
import { ServiceError } from "@/lib/types";
import { getRateLimitSalt } from "./config";
import { getSupabaseAdmin } from "./supabase";

/**
 * Database-backed abuse protection.
 *
 * IP addresses are hashed with a server-only salt before being used as a key;
 * raw IPs are never stored or logged. Counters live in public.rate_limits and
 * are updated through atomic RPCs (row-locked upsert in PostgreSQL), so they
 * survive restarts and are correct across concurrent requests. An IP is only
 * ever an additional signal — never an identity — because friends often share
 * one Wi-Fi network. Shared connections get a short pause after an unusual
 * burst, not a permanent block.
 */

export function clientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = headers.get("x-real-ip")?.trim();
  return real || "local";
}

/** One-way, salted fingerprint of an IP. Never reversible. */
export function hashIp(ip: string): string {
  return createHash("sha256").update(`${getRateLimitSalt()}:${ip}`).digest("hex").slice(0, 40);
}

interface RateLimitHitResult {
  allowed: boolean;
  count: number;
  retry_after_seconds: number;
  last_hit_at: string | null;
}

interface RateLimitPeekResult {
  count: number;
  retry_after_seconds: number;
  last_hit_at: string | null;
  window_start: string | null;
}

function secondsFromMs(windowMs: number): number {
  return Math.min(86400, Math.max(1, Math.ceil(windowMs / 1000)));
}

function serverError(): ServiceError {
  return new ServiceError(
    "SERVER_ERROR",
    "Something went wrong. Please try again in a moment.",
  );
}

async function hitRateLimit(
  key: string,
  windowMs: number,
  limit: number | null,
): Promise<RateLimitHitResult> {
  const { data, error } = await getSupabaseAdmin().rpc("rate_limit_hit", {
    p_key: key,
    p_window_seconds: secondsFromMs(windowMs),
    p_limit: limit,
  });
  if (error) throw serverError();
  const result = (data ?? {}) as Partial<RateLimitHitResult>;
  return {
    allowed: result.allowed === true,
    count: typeof result.count === "number" ? result.count : 0,
    retry_after_seconds:
      typeof result.retry_after_seconds === "number" ? result.retry_after_seconds : 1,
    last_hit_at: typeof result.last_hit_at === "string" ? result.last_hit_at : null,
  };
}

async function peekRateLimit(key: string, windowMs: number): Promise<RateLimitPeekResult> {
  const { data, error } = await getSupabaseAdmin().rpc("rate_limit_peek", {
    p_key: key,
    p_window_seconds: secondsFromMs(windowMs),
  });
  if (error) throw serverError();
  const result = (data ?? {}) as Partial<RateLimitPeekResult>;
  return {
    count: typeof result.count === "number" ? result.count : 0,
    retry_after_seconds:
      typeof result.retry_after_seconds === "number" ? result.retry_after_seconds : 1,
    last_hit_at: typeof result.last_hit_at === "string" ? result.last_hit_at : null,
    window_start: typeof result.window_start === "string" ? result.window_start : null,
  };
}

export interface RateLimitOptions {
  key: string;
  limit: number;
  windowMs: number;
  message?: string;
}

/**
 * Sliding-window-equivalent attempt cap (fixed window per key, atomic). Throws
 * RATE_LIMITED with retryAfterSeconds when the caller has exceeded the allowance.
 */
export async function enforceRateLimit({
  key,
  limit,
  windowMs,
  message,
}: RateLimitOptions): Promise<void> {
  const result = await hitRateLimit(key, windowMs, limit);
  if (!result.allowed) {
    throw new ServiceError(
      "RATE_LIMITED",
      message ?? "Too many attempts just now. Please wait a little while and try again.",
      undefined,
      Math.max(1, result.retry_after_seconds),
    );
  }
}

/** Counters that only reset on success (used for passphrase / recovery guesses). */
export async function countFailure(key: string, windowMs: number): Promise<number> {
  const result = await hitRateLimit(key, windowMs, null);
  return result.count;
}

export async function clearFailures(key: string): Promise<void> {
  const { error } = await getSupabaseAdmin().rpc("rate_limit_clear", { p_key: key });
  if (error) throw serverError();
}

export async function failuresInWindow(key: string, windowMs: number): Promise<number> {
  return (await peekRateLimit(key, windowMs)).count;
}

export async function failureRetryAfterSeconds(key: string, windowMs: number): Promise<number> {
  const result = await peekRateLimit(key, windowMs);
  return Math.max(1, result.retry_after_seconds);
}

const BURST_WINDOW_MS = 5 * 60_000;
const BURST_SOFT_THRESHOLD = 12;
const BURST_SPACING_MS = 3000;

/**
 * Additional signal for registration bursts from one network. Allows normal
 * shared-Wi-Fi joining, but asks for a brief pause after unusually many rapid
 * new registrations from the same hashed IP.
 */
export async function guardJoinBurst(ipHash: string): Promise<void> {
  const result = await peekRateLimit(`join-success:${ipHash}`, BURST_WINDOW_MS);
  if (result.count < BURST_SOFT_THRESHOLD || !result.last_hit_at) return;
  const last = Date.parse(result.last_hit_at);
  if (!Number.isFinite(last)) return;
  const remaining = BURST_SPACING_MS - (Date.now() - last);
  if (remaining > 0) {
    const retryAfterSeconds = Math.max(1, Math.ceil(remaining / 1000));
    throw new ServiceError(
      "RATE_LIMITED",
      "Lots of friends are joining from this connection. Please wait a few seconds and try again.",
      undefined,
      retryAfterSeconds,
    );
  }
}

export async function recordJoinSuccess(ipHash: string): Promise<void> {
  await hitRateLimit(`join-success:${ipHash}`, BURST_WINDOW_MS, null);
}
