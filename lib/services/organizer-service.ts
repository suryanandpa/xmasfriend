import type {
  ConstraintInput,
  DrawResult,
  OrganizerRoom,
} from "@/lib/types";
import { apiRequest } from "./api";

export interface OrganizerAuthState {
  authenticated: boolean;
  configured: boolean;
}

/**
 * Organiser-only operations. Every endpoint verifies the organiser session
 * cookie server-side; hiding the route is not the security boundary. None of
 * these responses include the final assignment mapping.
 */
export const organizerService = {
  getAuthState(): Promise<OrganizerAuthState> {
    return apiRequest<OrganizerAuthState>("/api/organizer/session");
  },

  login(passphrase: string): Promise<{ authenticated: boolean }> {
    return apiRequest<{ authenticated: boolean }>("/api/organizer/session", {
      method: "POST",
      json: { passphrase },
    });
  },

  async logout(): Promise<void> {
    await apiRequest<{ authenticated: boolean }>("/api/organizer/session", {
      method: "DELETE",
    });
  },

  getOrganizerRoom(): Promise<OrganizerRoom> {
    return apiRequest<OrganizerRoom>("/api/organizer/room");
  },

  setRegistration(status: "open" | "closed"): Promise<OrganizerRoom> {
    return apiRequest<OrganizerRoom>("/api/organizer/registration", {
      method: "POST",
      json: { status },
    });
  },

  addConstraint(input: ConstraintInput): Promise<OrganizerRoom> {
    return apiRequest<OrganizerRoom>("/api/organizer/constraints", {
      method: "POST",
      json: input,
    });
  },

  updateConstraint(constraintId: string, input: ConstraintInput): Promise<OrganizerRoom> {
    return apiRequest<OrganizerRoom>(
      `/api/organizer/constraints/${encodeURIComponent(constraintId)}`,
      { method: "PATCH", json: input },
    );
  },

  removeConstraint(constraintId: string): Promise<OrganizerRoom> {
    return apiRequest<OrganizerRoom>(
      `/api/organizer/constraints/${encodeURIComponent(constraintId)}`,
      { method: "DELETE" },
    );
  },

  removeParticipant(participantId: string): Promise<OrganizerRoom> {
    return apiRequest<OrganizerRoom>(
      `/api/organizer/participants/${encodeURIComponent(participantId)}`,
      { method: "DELETE" },
    );
  },

  /** Mints a one-time, 48-hour rescue link for one participant. Never returns assignment data. */
  createRescueLink(participantId: string): Promise<{ ok: true; url: string }> {
    return apiRequest<{ ok: true; url: string }>(
      `/api/organizer/participants/${encodeURIComponent(participantId)}/rescue-link`,
      { method: "POST" },
    );
  },

  startDraw(): Promise<DrawResult> {
    return apiRequest<DrawResult>("/api/organizer/draw", { method: "POST" });
  },
};
