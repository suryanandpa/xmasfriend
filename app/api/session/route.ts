import type { NextRequest } from "next/server";
import { getParticipantToken, jsonError, jsonOk } from "@/lib/server/http";
import { getSessionSnapshot } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public lobby plus, if the HttpOnly session cookie is valid, only that participant's own identity. */
export async function GET(request: NextRequest) {
  try {
    return jsonOk(await getSessionSnapshot(getParticipantToken(request)));
  } catch (error) {
    return jsonError(error);
  }
}
