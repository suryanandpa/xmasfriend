import type { NextRequest } from "next/server";
import { getParticipantToken, jsonError, jsonOk } from "@/lib/server/http";
import { getMyAssignment } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Returns ONLY the signed-in participant's own recipient name.
 * No participant ID is accepted from the browser.
 */
export async function GET(request: NextRequest) {
  try {
    return jsonOk(await getMyAssignment(getParticipantToken(request)));
  } catch (error) {
    return jsonError(error);
  }
}
