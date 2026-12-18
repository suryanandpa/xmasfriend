export type RoomStatus = "open" | "closed" | "finalised";

export type ConstraintKind = "fixed" | "forbidden";

/** Public participant shape. Deliberately contains no internal IDs or secrets. */
export interface PublicParticipant {
  name: string;
  joinedAt: string;
  isYou?: boolean;
}

/** The only room shape participant-facing screens receive. */
export interface PublicRoom {
  groupName: string;
  status: RoomStatus;
  participantCount: number;
  participants: PublicParticipant[];
  drawFinalised: boolean;
  finalisedAt: string | null;
  createdAt: string;
}

/**
 * Participant identity as seen by the browser. It is always resolved on the
 * server from the HttpOnly session cookie — never from an ID sent by the UI.
 */
export interface ParticipantIdentity {
  name: string;
  giftOpened: boolean;
}

export interface SessionSnapshot {
  participant: ParticipantIdentity | null;
  room: PublicRoom;
}

export interface JoinResult {
  participant: ParticipantIdentity;
  room: PublicRoom;
}

export interface OrganizerParticipant {
  id: string;
  name: string;
  joinedAt: string;
}

export interface Constraint {
  id: string;
  kind: ConstraintKind;
  giverId: string;
  giverName: string;
  recipientId: string;
  recipientName: string;
}

export interface ConstraintInput {
  kind: ConstraintKind;
  giverId: string;
  recipientId: string;
}

export interface ValidationResult {
  feasible: boolean;
  reasons: string[];
}

/** Organiser-only dashboard shape. It never contains the draw mapping. */
export interface OrganizerRoom {
  groupName: string;
  status: RoomStatus;
  createdAt: string;
  finalisedAt: string | null;
  participants: OrganizerParticipant[];
  constraints: Constraint[];
  validation: ValidationResult;
  registrationClosed: boolean;
  canEditConstraints: boolean;
}

/** The only assignment shape the participant UI ever receives. */
export interface MyAssignment {
  recipientName: string;
}

export interface DrawResult {
  finalisedAt: string;
}

export type ServiceErrorCode =
  | "INVALID_INPUT"
  | "INVALID_NAME"
  | "NAME_TAKEN"
  | "ALREADY_JOINED"
  | "ROOM_CLOSED"
  | "ROOM_NOT_CLOSED"
  | "ROOM_FINALISED"
  | "ROOM_FULL"
  | "NOT_A_PARTICIPANT"
  | "NOT_READY"
  | "CONSTRAINT_NOT_FOUND"
  | "DUPLICATE_CONSTRAINT"
  | "INFEASIBLE"
  | "ALREADY_FINALISED"
  | "UNAUTHORIZED"
  | "RATE_LIMITED"
  | "NOT_CONFIGURED"
  | "SERVER_ERROR";

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;
  readonly details?: string[];
  readonly retryAfterSeconds?: number;

  constructor(
    code: ServiceErrorCode,
    message: string,
    details?: string[],
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function getServiceErrorMessage(error: unknown): string {
  if (error instanceof ServiceError) return error.message;
  return "Something went wrong. Please try again in a moment.";
}

export function getServiceError(error: unknown): ServiceError | null {
  return error instanceof ServiceError ? error : null;
}

export const MAX_PARTICIPANTS = 100;
export const MIN_DRAW_PARTICIPANTS = 2;
export const MAX_NAME_LENGTH = 50;
