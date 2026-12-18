import type { NextRequest } from "next/server";
import { assertSameOrigin, getOrganizerToken, jsonError, jsonOk } from "@/lib/server/http";
import { startDraw } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Finalises the draw once. The response never includes the assignment mapping. */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const result = await startDraw(getOrganizerToken(request));
    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
