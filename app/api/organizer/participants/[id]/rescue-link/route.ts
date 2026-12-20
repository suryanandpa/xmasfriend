import type { NextRequest } from "next/server";
import {
  assertSameOrigin,
  getOrganizerToken,
  jsonError,
  jsonOk,
  requestOrigin,
} from "@/lib/server/http";
import { createRescueLink } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * Organiser-only: creates a one-time rescue link for a participant in the
 * active room. Allowed while joining is open, closed, or after the draw.
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    assertSameOrigin(request);
    const { id } = await params;
    const result = await createRescueLink(getOrganizerToken(request), id, requestOrigin(request));
    return jsonOk({ ok: true, url: result.url });
  } catch (error) {
    return jsonError(error);
  }
}
