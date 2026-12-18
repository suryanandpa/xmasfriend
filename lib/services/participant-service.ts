import type { JoinResult, SessionSnapshot } from "@/lib/types";
import { apiRequest } from "./api";

/**
 * Participant session boundary. Identity is always derived server-side from the
 * HttpOnly session cookie; these methods never send a participant ID.
 */
export const participantService = {
  getSession(): Promise<SessionSnapshot> {
    return apiRequest<SessionSnapshot>("/api/session");
  },

  joinGroup(name: string): Promise<JoinResult> {
    return apiRequest<JoinResult>("/api/participants", {
      method: "POST",
      json: { name },
    });
  },
};
