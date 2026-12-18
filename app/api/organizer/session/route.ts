import type { NextRequest } from "next/server";
import {
  assertSameOrigin,
  clearOrganizerCookie,
  getOrganizerToken,
  jsonError,
  jsonOk,
  readJsonObject,
  setOrganizerCookie,
} from "@/lib/server/http";
import {
  clearFailures,
  clientIpFromHeaders,
  countFailure,
  failureRetryAfterSeconds,
  failuresInWindow,
  hashIp,
} from "@/lib/server/rate-limit";
import {
  getOrganizerAuthState,
  organizerLogin,
  organizerLogout,
} from "@/lib/server/store";
import { ServiceError } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FAILURE_WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 8;

/** Tells the discreet studio whether this browser already has a valid organiser session. */
export async function GET(request: NextRequest) {
  try {
    return jsonOk(await getOrganizerAuthState(getOrganizerToken(request)));
  } catch (error) {
    return jsonError(error);
  }
}

/** Passphrase → short-lived HttpOnly, SameSite=Strict organiser session cookie. */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ipHash = hashIp(clientIpFromHeaders(request.headers));
    const failKey = `organizer-login-fail:${ipHash}`;
    if ((await failuresInWindow(failKey, FAILURE_WINDOW_MS)) >= MAX_FAILURES) {
      throw new ServiceError(
        "RATE_LIMITED",
        "Too many passphrase attempts. Please wait a little while and try again.",
        undefined,
        await failureRetryAfterSeconds(failKey, FAILURE_WINDOW_MS),
      );
    }

    const body = await readJsonObject(request);
    if (typeof body.passphrase !== "string" || body.passphrase.length === 0) {
      throw new ServiceError("INVALID_INPUT", "Enter the organiser passphrase.");
    }

    try {
      const token = await organizerLogin(body.passphrase);
      await clearFailures(failKey);
      const response = jsonOk({ authenticated: true });
      setOrganizerCookie(response, request, token);
      return response;
    } catch (error) {
      if (error instanceof ServiceError && error.code === "UNAUTHORIZED") {
        await countFailure(failKey, FAILURE_WINDOW_MS);
      }
      throw error;
    }
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    await organizerLogout(getOrganizerToken(request));
    const response = jsonOk({ authenticated: false });
    clearOrganizerCookie(response, request);
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
