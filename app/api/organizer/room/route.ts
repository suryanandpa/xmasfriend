import type { NextRequest } from "next/server";
import { getOrganizerToken, jsonError, jsonOk } from "@/lib/server/http";
import { getOrganizerRoom } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Organiser-only dashboard data. Requires the organiser session cookie. */
export async function GET(request: NextRequest) {
  try {
    return jsonOk(await getOrganizerRoom(getOrganizerToken(request)));
  } catch (error) {
    return jsonError(error);
  }
}
