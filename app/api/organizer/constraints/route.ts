import type { NextRequest } from "next/server";
import {
  assertSameOrigin,
  getOrganizerToken,
  jsonError,
  jsonOk,
  readJsonObject,
} from "@/lib/server/http";
import { addConstraint } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readJsonObject(request);
    const room = await addConstraint(getOrganizerToken(request), body);
    return jsonOk(room, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
