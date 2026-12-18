import type { NextRequest } from "next/server";
import {
  assertSameOrigin,
  getOrganizerToken,
  jsonError,
  jsonOk,
  readJsonObject,
} from "@/lib/server/http";
import { removeConstraint, updateConstraint } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    assertSameOrigin(request);
    const { id } = await params;
    const body = await readJsonObject(request);
    const room = await updateConstraint(getOrganizerToken(request), id, body);
    return jsonOk(room);
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    assertSameOrigin(request);
    const { id } = await params;
    const room = await removeConstraint(getOrganizerToken(request), id);
    return jsonOk(room);
  } catch (error) {
    return jsonError(error);
  }
}
