import type { NextRequest } from "next/server";
import {
  assertSameOrigin,
  jsonError,
  jsonOk,
  readJsonObject,
  setParticipantCookie,
} from "@/lib/server/http";
import { clientIpFromHeaders, enforceRateLimit, hashIp } from "@/lib/server/rate-limit";
import { redeemRescueLink } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Redeems a one-time rescue link. On success the old sessions are revoked and
 * a fresh HttpOnly participant cookie is set, identically to joining.
 */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ipHash = hashIp(clientIpFromHeaders(request.headers));
    await enforceRateLimit({
      key: `rescue:${ipHash}`,
      limit: 30,
      windowMs: 10 * 60_000,
      message: "Too many attempts just now. Please wait a little while and try again.",
    });

    const body = await readJsonObject(request);
    const outcome = await redeemRescueLink(body.token, ipHash);

    const response = jsonOk({ ok: true });
    setParticipantCookie(response, request, outcome.token);
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
