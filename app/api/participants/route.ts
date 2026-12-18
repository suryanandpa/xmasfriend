import type { NextRequest } from "next/server";
import {
  assertSameOrigin,
  getParticipantToken,
  jsonError,
  jsonOk,
  readJsonObject,
  setParticipantCookie,
} from "@/lib/server/http";
import { clientIpFromHeaders, enforceRateLimit, hashIp } from "@/lib/server/rate-limit";
import { joinGroup } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Join the one private group with a name only. Server enforces uniqueness + issues session. */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const ipHash = hashIp(clientIpFromHeaders(request.headers));
    await enforceRateLimit({
      key: `join:${ipHash}`,
      limit: 25,
      windowMs: 10 * 60_000,
      message: "Lots of names are being added from this connection. Please wait a little and try again.",
    });

    const body = await readJsonObject(request);
    const outcome = await joinGroup({
      name: body.name,
      ipHash,
      existingToken: getParticipantToken(request),
    });

    const response = jsonOk(outcome.result, { status: 201 });
    setParticipantCookie(response, request, outcome.token);
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
