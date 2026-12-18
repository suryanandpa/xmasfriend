import type { NextRequest } from "next/server";
import { assertSameOrigin, getParticipantToken, jsonError, jsonOk } from "@/lib/server/http";
import { markGiftOpened } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Marks the signed-in participant's own gift as opened (presentation state only). */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const participant = await markGiftOpened(getParticipantToken(request));
    return jsonOk({ participant });
  } catch (error) {
    return jsonError(error);
  }
}
