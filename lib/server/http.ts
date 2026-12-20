import { NextResponse, type NextRequest } from "next/server";
import { ServiceError, type ServiceErrorCode } from "@/lib/types";
import { ORGANIZER_COOKIE, PARTICIPANT_COOKIE, ORGANIZER_SESSION_SECONDS, PARTICIPANT_SESSION_SECONDS } from "./config";

const MAX_BODY_BYTES = 16_384;

const STATUS_BY_CODE: Record<ServiceErrorCode, number> = {
  INVALID_INPUT: 400,
  INVALID_NAME: 400,
  NAME_TAKEN: 409,
  ALREADY_JOINED: 409,
  ROOM_CLOSED: 409,
  ROOM_NOT_CLOSED: 409,
  ROOM_FINALISED: 409,
  ROOM_FULL: 409,
  NOT_A_PARTICIPANT: 401,
  NOT_READY: 409,
  CONSTRAINT_NOT_FOUND: 404,
  DUPLICATE_CONSTRAINT: 409,
  INFEASIBLE: 422,
  ALREADY_FINALISED: 409,
  UNAUTHORIZED: 401,
  RATE_LIMITED: 429,
  NOT_CONFIGURED: 503,
  SERVER_ERROR: 500,
};

export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init?.headers ?? {}) },
  });
}

export function jsonError(error: unknown): NextResponse {
  if (error instanceof ServiceError) {
    const headers: Record<string, string> = { "Cache-Control": "no-store" };
    if (error.retryAfterSeconds) headers["Retry-After"] = String(error.retryAfterSeconds);
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
          ...(error.retryAfterSeconds ? { retryAfterSeconds: error.retryAfterSeconds } : {}),
        },
      },
      { status: STATUS_BY_CODE[error.code] ?? 500, headers },
    );
  }
  return NextResponse.json(
    {
      error: {
        code: "SERVER_ERROR",
        message: "Something went wrong. Please try again in a moment.",
      },
    },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Blocks cross-site state-changing requests. SameSite cookies are the first
 * line of defence; this checks the Origin header as a second, cheap layer.
 */
export function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get("origin");
  if (!origin) return;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ServiceError("UNAUTHORIZED", "That request couldn’t be verified.");
  }
  const requestHost =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ??
    request.headers.get("host") ??
    request.nextUrl.host;
  if (originHost !== requestHost) {
    throw new ServiceError("UNAUTHORIZED", "That request couldn’t be verified.");
  }
}

/** Public origin for links the organiser will share (respects proxy headers). */
export function requestOrigin(request: NextRequest): string {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto =
    forwardedProto === "https"
      ? "https"
      : forwardedProto === "http"
        ? "http"
        : request.nextUrl.protocol === "https:"
          ? "https"
          : "http";
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ??
    request.headers.get("host") ??
    request.nextUrl.host;
  if (!/^[A-Za-z0-9.\-:\[\]]+$/.test(host)) return request.nextUrl.origin;
  return `${proto}://${host}`;
}

/** Small, strict JSON body reader. Rejects oversized, malformed, non-object bodies. */
export async function readJsonObject(request: NextRequest): Promise<Record<string, unknown>> {
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new ServiceError("INVALID_INPUT", "That request is too large.");
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    throw new ServiceError("INVALID_INPUT", "That request is too large.");
  }
  if (!text) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ServiceError("INVALID_INPUT", "That request couldn’t be read.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ServiceError("INVALID_INPUT", "That request couldn’t be read.");
  }
  return parsed as Record<string, unknown>;
}

function isSecureRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  return forwardedProto === "https" || request.nextUrl.protocol === "https:";
}

export function getParticipantToken(request: NextRequest): string | undefined {
  return request.cookies.get(PARTICIPANT_COOKIE)?.value;
}

export function getOrganizerToken(request: NextRequest): string | undefined {
  return request.cookies.get(ORGANIZER_COOKIE)?.value;
}

export function setParticipantCookie(response: NextResponse, request: NextRequest, token: string): void {
  response.cookies.set(PARTICIPANT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: PARTICIPANT_SESSION_SECONDS,
    priority: "high",
  });
}

export function clearParticipantCookie(response: NextResponse, request: NextRequest): void {
  response.cookies.set(PARTICIPANT_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: 0,
  });
}

export function setOrganizerCookie(response: NextResponse, request: NextRequest, token: string): void {
  response.cookies.set(ORGANIZER_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: ORGANIZER_SESSION_SECONDS,
    priority: "high",
  });
}

export function clearOrganizerCookie(response: NextResponse, request: NextRequest): void {
  response.cookies.set(ORGANIZER_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: 0,
  });
}
