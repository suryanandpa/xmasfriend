import type { MyAssignment, ParticipantIdentity } from "@/lib/types";
import { apiRequest } from "./api";

/**
 * The narrow reveal boundary. The server resolves the participant from the
 * HttpOnly session cookie and returns only { recipientName }.
 */
export const assignmentService = {
  getMyAssignment(): Promise<MyAssignment> {
    return apiRequest<MyAssignment>("/api/assignment");
  },

  async markGiftOpened(): Promise<ParticipantIdentity | null> {
    const result = await apiRequest<{ participant: ParticipantIdentity }>(
      "/api/assignment/opened",
      { method: "POST" },
    );
    return result.participant ?? null;
  },
};
