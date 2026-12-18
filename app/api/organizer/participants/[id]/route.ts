import type { NextRequest } from "next/server";
import { assertSameOrigin, getOrganizerToken, jsonError, jsonOk } from "@/lib/server/http";
import { removeParticipant } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

/** Removes a participant before the draw is finalised. Rules referencing them cascade. */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    assertSameOrigin(request);
    const { id } = await params;
    const room = await removeParticipant(getOrganizerToken(request), id);
    return jsonOk(room);
  } catch (error) {
    return jsonError(error);
  }
}
