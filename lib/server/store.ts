/**
 * Authoritative single-group server store for "Aliyan maar and Aliyathikal".
 *
 * This module is server-only (Node runtime) and persists to Supabase
 * PostgreSQL through the server-only client in `./supabase`. It holds sessions
 * (as keyed hashes), recovery-code hashes, organiser constraints, and the
 * final draw mapping — none of which ever leave the server except through the
 * narrow DTOs returned below.
 *
 * Security boundaries enforced here and in the database:
 *   - RLS is enabled with zero client policies; only the server secret key
 *     (service_role) can read/write, and only via least-privilege grants/RPCs.
 *   - Post-finalisation immutability is enforced by database triggers.
 *   - Draw finalisation runs in the atomic `finalize_room_draw` RPC.
 *   - The organiser never receives the assignment mapping.
 */

import "server-only";
import { normaliseDisplayName, participantNameKey } from "@/lib/group";
import {
  MAX_NAME_LENGTH,
  MIN_DRAW_PARTICIPANTS,
  ServiceError,
  type ConstraintInput,
  type ConstraintKind,
  type JoinResult,
  type MyAssignment,
  type OrganizerRoom,
  type ParticipantIdentity,
  type PublicRoom,
  type RoomStatus,
  type SessionSnapshot,
} from "@/lib/types";
import {
  generateEngineAssignment,
  validateEngineConstraints,
  type EngineConstraint,
  type EngineParticipant,
} from "./assignment-engine";
import {
  ORGANIZER_SESSION_SECONDS,
  PARTICIPANT_SESSION_SECONDS,
  getGroupName,
  getOrganizerPassphrase,
  getRecoveryKey,
  getSessionSecret,
  getRoomSlug,
} from "./config";
import {
  hashRecoveryCode,
  randomToken,
  safeEqualText,
  sha256,
  signOrganizerToken,
  verifyOrganizerToken,
} from "./crypto";
import { guardJoinBurst, recordJoinSuccess } from "./rate-limit";
import {
  createRescueToken,
  parseRescueToken,
  verifyRescueToken,
} from "./rescue-link";
import { getSupabaseAdmin } from "./supabase";

/* --------------------------------- Row types -------------------------------- */

interface RoomRow {
  id: string;
  slug: string;
  name: string;
  status: RoomStatus;
  finalised_at: string | null;
  max_participants: number;
  created_at: string;
}

interface ParticipantRow {
  id: string;
  room_id: string;
  display_name: string;
  normalized_name: string;
  recovery_code_hash: string;
  created_at: string;
}

interface ParticipantSessionRow {
  id: string;
  participant_id: string;
  room_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
}

interface OrganizerSessionRow {
  id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
}

interface ConstraintRow {
  id: string;
  room_id: string;
  giver_id: string;
  recipient_id: string;
  rule_type: ConstraintKind;
}

interface AssignmentRow {
  id: string;
  room_id: string;
  giver_id: string;
  recipient_id: string;
  revealed_at: string | null;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function serverError(): ServiceError {
  return new ServiceError(
    "SERVER_ERROR",
    "Something went wrong. Please try again in a moment.",
  );
}

function alreadyJoinedError(): ServiceError {
  return new ServiceError(
    "ALREADY_JOINED",
    "You’ve already joined on this device.",
  );
}

function nameTakenError(): ServiceError {
  return new ServiceError(
    "NAME_TAKEN",
    "There’s already someone with that name in the group. Add a surname or an initial so everyone knows who’s who.",
  );
}

function roomFullError(): ServiceError {
  return new ServiceError("ROOM_FULL", "The group is full and can’t take any more names.");
}

function roomClosedError(room: RoomRow): ServiceError {
  return new ServiceError(
    "ROOM_CLOSED",
    room.status === "finalised"
      ? "The draw has already taken place. Only friends who joined before the draw can open a gift."
      : "Registration is closed right now. Ask the organiser if you should have been added before the draw.",
  );
}

function roomNotClosedError(): ServiceError {
  return new ServiceError("ROOM_NOT_CLOSED", "Close registration before starting the draw.");
}

function roomFinalisedError(message = "The draw is complete. The guest list and rules are now locked."): ServiceError {
  return new ServiceError("ROOM_FINALISED", message);
}

function alreadyFinalisedError(): ServiceError {
  return new ServiceError(
    "ALREADY_FINALISED",
    "The draw has already been finalised and can’t be repeated.",
  );
}

function notAParticipantError(): ServiceError {
  return new ServiceError(
    "NOT_A_PARTICIPANT",
    "Join the group first to open your gift.",
  );
}

function organizerSessionExpiredError(): ServiceError {
  return new ServiceError(
    "UNAUTHORIZED",
    "Your organiser session has ended. Please enter the passphrase again.",
  );
}

function rescueLinkInvalidError(): ServiceError {
  return new ServiceError(
    "INVALID_INPUT",
    "This link has expired or was already used. Ask Surya for a new one.",
  );
}

/* ------------------------------- Room bootstrap ------------------------------ */

function asRoomRow(value: unknown): RoomRow | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    typeof row.slug !== "string" ||
    typeof row.name !== "string" ||
    (row.status !== "open" && row.status !== "closed" && row.status !== "finalised") ||
    typeof row.created_at !== "string"
  ) {
    return null;
  }
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    status: row.status,
    finalised_at: typeof row.finalised_at === "string" ? row.finalised_at : null,
    max_participants:
      typeof row.max_participants === "number" ? row.max_participants : 100,
    created_at: row.created_at,
  };
}

/** Returns the single group's room row, creating it atomically on first use. */
async function ensureRoom(): Promise<RoomRow> {
  const { data, error } = await getSupabaseAdmin().rpc("ensure_room", {
    p_slug: getRoomSlug(),
    p_name: getGroupName(),
  });
  if (error) throw serverError();
  const room = asRoomRow(data);
  if (!room) throw serverError();
  return room;
}

async function getRoomById(roomId: string): Promise<RoomRow | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("rooms")
    .select("id, slug, name, status, finalised_at, max_participants, created_at")
    .eq("id", roomId)
    .maybeSingle();
  if (error) throw serverError();
  return asRoomRow(data);
}

/* --------------------------------- Queries ---------------------------------- */

async function listParticipants(roomId: string): Promise<ParticipantRow[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("participants")
    .select("id, room_id, display_name, normalized_name, recovery_code_hash, created_at")
    .eq("room_id", roomId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw serverError();
  return (Array.isArray(data) ? data : []) as ParticipantRow[];
}

async function listConstraints(roomId: string): Promise<ConstraintRow[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("constraints")
    .select("id, room_id, giver_id, recipient_id, rule_type")
    .eq("room_id", roomId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw serverError();
  return (Array.isArray(data) ? data : []) as ConstraintRow[];
}

async function hasOpenedGift(roomId: string, participantId: string): Promise<boolean> {
  const { data, error } = await getSupabaseAdmin()
    .from("assignments")
    .select("revealed_at")
    .eq("room_id", roomId)
    .eq("giver_id", participantId)
    .maybeSingle();
  if (error) throw serverError();
  const row = data as { revealed_at: string | null } | null;
  return Boolean(row?.revealed_at);
}

/* ------------------------------- Projections ------------------------------- */

function toPublicRoom(
  room: RoomRow,
  participants: ParticipantRow[],
  viewerParticipantId: string | null,
): PublicRoom {
  return {
    groupName: getGroupName(),
    status: room.status,
    participantCount: participants.length,
    participants: participants.map((participant) => ({
      name: participant.display_name,
      joinedAt: participant.created_at,
      isYou: viewerParticipantId === participant.id,
    })),
    drawFinalised: room.status === "finalised",
    finalisedAt: room.finalised_at,
    createdAt: room.created_at,
  };
}

function toEngineParticipants(participants: ParticipantRow[]): EngineParticipant[] {
  return participants.map((participant) => ({
    id: participant.id,
    name: participant.display_name,
  }));
}

function toEngineConstraints(constraints: ConstraintRow[]): EngineConstraint[] {
  return constraints.map((constraint) => ({
    kind: constraint.rule_type,
    giverId: constraint.giver_id,
    recipientId: constraint.recipient_id,
  }));
}

/**
 * Organiser DTO. Deliberately never includes any assignment rows: the
 * organiser is blind to the final mapping.
 */
function toOrganizerRoom(
  room: RoomRow,
  participants: ParticipantRow[],
  constraints: ConstraintRow[],
): OrganizerRoom {
  const names = new Map(participants.map((participant) => [participant.id, participant.display_name]));
  const validation =
    room.status === "finalised"
      ? { feasible: true, reasons: [] }
      : validateEngineConstraints(toEngineParticipants(participants), toEngineConstraints(constraints));

  return {
    groupName: getGroupName(),
    status: room.status,
    createdAt: room.created_at,
    finalisedAt: room.finalised_at,
    participants: participants.map((participant) => ({
      id: participant.id,
      name: participant.display_name,
      joinedAt: participant.created_at,
    })),
    constraints: constraints.map((constraint) => ({
      id: constraint.id,
      kind: constraint.rule_type,
      giverId: constraint.giver_id,
      giverName: names.get(constraint.giver_id) ?? "Unknown",
      recipientId: constraint.recipient_id,
      recipientName: names.get(constraint.recipient_id) ?? "Unknown",
    })),
    validation,
    registrationClosed: room.status !== "open",
    canEditConstraints: room.status === "closed",
  };
}

async function buildOrganizerRoom(room: RoomRow): Promise<OrganizerRoom> {
  const [participants, constraints] = await Promise.all([
    listParticipants(room.id),
    listConstraints(room.id),
  ]);
  return toOrganizerRoom(room, participants, constraints);
}

function identityFor(participant: ParticipantRow, giftOpened: boolean): ParticipantIdentity {
  return { name: participant.display_name, giftOpened };
}

/* ------------------------------ Session helpers ----------------------------- */

interface ResolvedParticipant {
  participant: ParticipantRow;
  session: ParticipantSessionRow;
}

async function resolveParticipantByToken(
  room: RoomRow,
  token: string | undefined,
): Promise<ResolvedParticipant | null> {
  if (!token) return null;
  const supabase = getSupabaseAdmin();
  const { data: sessionData, error: sessionError } = await supabase
    .from("participant_sessions")
    .select("id, participant_id, room_id, token_hash, expires_at, revoked_at")
    .eq("token_hash", sha256(token))
    .maybeSingle();
  if (sessionError) throw serverError();
  const session = sessionData as ParticipantSessionRow | null;
  if (!session || session.room_id !== room.id || session.revoked_at !== null) return null;
  if (Date.parse(session.expires_at) <= Date.now()) return null;

  const { data: participantData, error: participantError } = await supabase
    .from("participants")
    .select("id, room_id, display_name, normalized_name, recovery_code_hash, created_at")
    .eq("id", session.participant_id)
    .eq("room_id", room.id)
    .maybeSingle();
  if (participantError) throw serverError();
  const participant = participantData as ParticipantRow | null;
  if (!participant) return null;

  return { participant, session };
}

function assertDisplayName(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new ServiceError("INVALID_NAME", "Please tell us your name.");
  }
  const name = normaliseDisplayName(raw);
  if (!name) {
    throw new ServiceError("INVALID_NAME", "Please tell us your name.");
  }
  if (name.length < 2) {
    throw new ServiceError("INVALID_NAME", "Please enter your full name.");
  }
  if (name.length > MAX_NAME_LENGTH) {
    throw new ServiceError(
      "INVALID_NAME",
      `Keep your name to ${MAX_NAME_LENGTH} characters or fewer.`,
    );
  }
  if (!/\p{L}/u.test(name)) {
    throw new ServiceError("INVALID_NAME", "Please enter your name using letters.");
  }
  return name;
}

/* ------------------------------ Participant ops ----------------------------- */

export interface JoinInput {
  name: unknown;
  ipHash: string;
  existingToken?: string;
}

export interface JoinOutcome {
  token: string;
  result: JoinResult;
  participantId: string;
}

export async function joinGroup(input: JoinInput): Promise<JoinOutcome> {
  const room = await ensureRoom();

  if (input.existingToken) {
    const existing = await resolveParticipantByToken(room, input.existingToken);
    if (existing) throw alreadyJoinedError();
  }

  const name = assertDisplayName(input.name);

  if (room.status !== "open") {
    throw roomClosedError(room);
  }

  const participants = await listParticipants(room.id);
  if (participants.length >= room.max_participants) {
    throw roomFullError();
  }
  const normalizedName = participantNameKey(name);
  if (participants.some((participant) => participant.normalized_name === normalizedName)) {
    throw nameTakenError();
  }

  await guardJoinBurst(input.ipHash);

  // Participant identity is the silent 180-day HttpOnly session cookie only.
  // The database column still requires a keyed hash, so a random unused value
  // is stored server-side and never shown to anyone.
  const recoveryKey = getRecoveryKey();
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + PARTICIPANT_SESSION_SECONDS * 1000).toISOString();

  const { data, error } = await getSupabaseAdmin().rpc("join_group", {
    p_room_id: room.id,
    p_display_name: name,
    p_normalized_name: normalizedName,
    p_recovery_hash: hashRecoveryCode(randomToken(32), recoveryKey),
    p_token_hash: sha256(token),
    p_expires_at: expiresAt,
  });

  if (error) {
    if (error.code === "23505") throw nameTakenError();
    const message = error.message ?? "";
    if (message.includes("ROOM_FULL")) throw roomFullError();
    if (message.includes("ROOM_CLOSED")) {
      let latest = room;
      try {
        latest = (await getRoomById(room.id)) ?? room;
      } catch {
        // Fall back to the last known status for the message only.
      }
      throw roomClosedError(latest);
    }
    throw serverError();
  }

  const created = (data ?? {}) as { participant_id?: unknown; created_at?: unknown };
  if (!isUuid(created.participant_id)) throw serverError();

  try {
    await recordJoinSuccess(input.ipHash);
  } catch {
    // The burst signal is an extra layer; a failure here must never hide a
    // successful join whose session was already created.
  }

  const participant: ParticipantRow = {
    id: created.participant_id,
    room_id: room.id,
    display_name: name,
    normalized_name: normalizedName,
    recovery_code_hash: "",
    created_at:
      typeof created.created_at === "string" ? created.created_at : new Date().toISOString(),
  };

  const roomAfter = (await getRoomById(room.id)) ?? room;
  const participantsAfter = await listParticipants(roomAfter.id);

  return {
    token,
    participantId: participant.id,
    result: {
      participant: identityFor(participant, false),
      room: toPublicRoom(roomAfter, participantsAfter, participant.id),
    },
  };
}

export async function getSessionSnapshot(
  token: string | undefined,
): Promise<SessionSnapshot> {
  const room = await ensureRoom();
  const resolved = await resolveParticipantByToken(room, token);
  const participants = await listParticipants(room.id);
  let identity: ParticipantIdentity | null = null;
  if (resolved) {
    const opened = await hasOpenedGift(room.id, resolved.participant.id);
    identity = identityFor(resolved.participant, opened);
  }
  return {
    participant: identity,
    room: toPublicRoom(room, participants, resolved?.participant.id ?? null),
  };
}

export async function getParticipantIdentity(
  token: string | undefined,
): Promise<ParticipantIdentity | null> {
  const room = await ensureRoom();
  const resolved = await resolveParticipantByToken(room, token);
  if (!resolved) return null;
  const opened = await hasOpenedGift(room.id, resolved.participant.id);
  return identityFor(resolved.participant, opened);
}

/* -------------------------------- Reveal ops -------------------------------- */

export async function getMyAssignment(token: string | undefined): Promise<MyAssignment> {
  const room = await ensureRoom();
  const resolved = await resolveParticipantByToken(room, token);
  if (!resolved) throw notAParticipantError();
  if (room.status !== "finalised") {
    throw new ServiceError("NOT_READY", "The gift isn’t ready yet. The draw hasn’t been finalised.");
  }

  const supabase = getSupabaseAdmin();
  const { data: assignmentData, error: assignmentError } = await supabase
    .from("assignments")
    .select("recipient_id")
    .eq("room_id", room.id)
    .eq("giver_id", resolved.participant.id)
    .maybeSingle();
  if (assignmentError) throw serverError();
  const assignment = assignmentData as { recipient_id: string } | null;
  if (!assignment) {
    throw new ServiceError("NOT_READY", "Your gift isn’t ready yet. Please try again shortly.");
  }

  const { data: recipientData, error: recipientError } = await supabase
    .from("participants")
    .select("display_name")
    .eq("id", assignment.recipient_id)
    .eq("room_id", room.id)
    .maybeSingle();
  if (recipientError) throw serverError();
  const recipient = recipientData as { display_name: string } | null;
  if (!recipient) {
    throw new ServiceError("NOT_READY", "Your gift isn’t ready yet. Please try again shortly.");
  }

  // Deliberately returns one name and nothing else.
  return { recipientName: recipient.display_name };
}

export async function markGiftOpened(token: string | undefined): Promise<ParticipantIdentity> {
  const room = await ensureRoom();
  const resolved = await resolveParticipantByToken(room, token);
  if (!resolved) throw notAParticipantError();
  if (room.status !== "finalised") {
    throw new ServiceError("NOT_READY", "The gift isn’t ready yet.");
  }

  const supabase = getSupabaseAdmin();
  const { data: assignmentData, error: assignmentError } = await supabase
    .from("assignments")
    .select("id, revealed_at")
    .eq("room_id", room.id)
    .eq("giver_id", resolved.participant.id)
    .maybeSingle();
  if (assignmentError) throw serverError();
  const assignment = assignmentData as Pick<AssignmentRow, "id" | "revealed_at"> | null;
  if (!assignment) {
    throw new ServiceError("NOT_READY", "The gift isn’t ready yet.");
  }

  if (assignment.revealed_at === null) {
    // Conditional update: one-time stamp, idempotent under concurrency.
    const { error: updateError } = await supabase
      .from("assignments")
      .update({ revealed_at: new Date().toISOString() })
      .eq("id", assignment.id)
      .eq("room_id", room.id)
      .eq("giver_id", resolved.participant.id)
      .is("revealed_at", null);
    if (updateError) throw serverError();
  }

  return identityFor(resolved.participant, true);
}

/* ------------------------------- Organiser ops ------------------------------ */

export async function organizerLogin(passphrase: string): Promise<string> {
  const expected = getOrganizerPassphrase();
  if (!expected) {
    throw new ServiceError(
      "NOT_CONFIGURED",
      "Organiser access isn’t configured on this server yet. Set ORGANIZER_PASSPHRASE and restart.",
    );
  }
  if (typeof passphrase !== "string" || !safeEqualText(passphrase, expected)) {
    throw new ServiceError("UNAUTHORIZED", "That passphrase isn’t right.");
  }

  const secret = getSessionSecret();
  const sessionId = randomToken(32);
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresAtSeconds = nowSeconds + ORGANIZER_SESSION_SECONDS;
  const expiresAtIso = new Date(expiresAtSeconds * 1000).toISOString();

  const { error } = await getSupabaseAdmin()
    .from("organizer_sessions")
    .insert({ token_hash: sha256(sessionId), expires_at: expiresAtIso });
  if (error) throw serverError();

  // Signed HttpOnly cookie value: v1.<sessionId>.<exp>.<hmacSha256>.
  return signOrganizerToken(sessionId, expiresAtSeconds, secret);
}

export function isOrganizerConfigured(): boolean {
  return getOrganizerPassphrase() !== null;
}

/**
 * Verifies the signed organiser cookie (HMAC-SHA256 + expiry, constant-time)
 * and confirms the embedded session id is still active in organizer_sessions.
 */
async function assertOrganizer(token: string | undefined): Promise<void> {
  if (!token) {
    throw new ServiceError("UNAUTHORIZED", "Organiser access is required.");
  }
  const secret = getSessionSecret();
  const payload = verifyOrganizerToken(token, secret);
  if (!payload) throw organizerSessionExpiredError();

  const { data, error } = await getSupabaseAdmin()
    .from("organizer_sessions")
    .select("id, token_hash, expires_at, revoked_at")
    .eq("token_hash", sha256(payload.sessionId))
    .maybeSingle();
  if (error) throw serverError();
  const session = data as OrganizerSessionRow | null;
  if (
    !session ||
    session.revoked_at !== null ||
    Date.parse(session.expires_at) <= Date.now()
  ) {
    throw organizerSessionExpiredError();
  }
}

export async function getOrganizerAuthState(token: string | undefined): Promise<{
  authenticated: boolean;
  configured: boolean;
}> {
  const configured = isOrganizerConfigured();
  if (!configured) return { authenticated: false, configured: false };
  try {
    await assertOrganizer(token);
    return { authenticated: true, configured: true };
  } catch {
    return { authenticated: false, configured: true };
  }
}

export async function organizerLogout(token: string | undefined): Promise<void> {
  if (!token) return;
  const secret = getSessionSecret();
  const payload = verifyOrganizerToken(token, secret);
  if (!payload) return;
  const { error } = await getSupabaseAdmin()
    .from("organizer_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("token_hash", sha256(payload.sessionId))
    .is("revoked_at", null);
  if (error) throw serverError();
}

export async function getOrganizerRoom(token: string | undefined): Promise<OrganizerRoom> {
  await assertOrganizer(token);
  const room = await ensureRoom();
  return buildOrganizerRoom(room);
}

function assertCanEditRules(room: RoomRow): void {
  if (room.status === "finalised") {
    throw roomFinalisedError();
  }
  if (room.status !== "closed") {
    throw new ServiceError(
      "ROOM_NOT_CLOSED",
      "Close registration before adding or changing rules.",
    );
  }
}

async function assertConstraintInput(room: RoomRow, input: ConstraintInput): Promise<void> {
  const kind: ConstraintKind = input.kind;
  if (kind !== "fixed" && kind !== "forbidden") {
    throw new ServiceError("INVALID_INPUT", "Choose either a fixed or forbidden rule.");
  }
  if (!isUuid(input.giverId) || !isUuid(input.recipientId)) {
    throw new ServiceError("INVALID_INPUT", "Both people must belong to this group.");
  }
  if (input.giverId === input.recipientId) {
    throw new ServiceError("INVALID_INPUT", "Someone can’t be paired with themselves.");
  }
  const participants = await listParticipants(room.id);
  const ids = new Set(participants.map((participant) => participant.id));
  if (!ids.has(input.giverId) || !ids.has(input.recipientId)) {
    throw new ServiceError("INVALID_INPUT", "Both people must belong to this group.");
  }
}

function parseConstraintInput(raw: unknown): ConstraintInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ServiceError("INVALID_INPUT", "Choose both people for this rule.");
  }
  const value = raw as Record<string, unknown>;
  if (typeof value.giverId !== "string" || typeof value.recipientId !== "string") {
    throw new ServiceError("INVALID_INPUT", "Choose both people for this rule.");
  }
  const kind = value.kind === "fixed" || value.kind === "forbidden" ? value.kind : null;
  if (!kind) {
    throw new ServiceError("INVALID_INPUT", "Choose either a fixed or forbidden rule.");
  }
  return { kind, giverId: value.giverId, recipientId: value.recipientId };
}

function isFinalisedTriggerError(error: { message?: string | null }): boolean {
  return (error.message ?? "").includes("finalised");
}

function constraintWriteError(error: { code?: string | null; message?: string | null }): ServiceError {
  if (error.code === "23505") {
    return new ServiceError("DUPLICATE_CONSTRAINT", "That rule is already on the list.");
  }
  if (error.code === "23503") {
    return new ServiceError("INVALID_INPUT", "Both people must belong to this group.");
  }
  if (error.code === "23514") {
    if (isFinalisedTriggerError(error)) return roomFinalisedError();
    return new ServiceError("INVALID_INPUT", "Someone can’t be paired with themselves.");
  }
  return serverError();
}

export async function setRegistration(
  token: string | undefined,
  status: unknown,
): Promise<OrganizerRoom> {
  if (status !== "open" && status !== "closed") {
    throw new ServiceError("INVALID_INPUT", "Choose whether registration is open or closed.");
  }
  await assertOrganizer(token);
  const room = await ensureRoom();
  if (room.status === "finalised") {
    throw roomFinalisedError("The draw is complete. Registration can no longer be changed.");
  }
  if (room.status === status) return buildOrganizerRoom(room);

  const { error } = await getSupabaseAdmin()
    .from("rooms")
    .update({ status })
    .eq("id", room.id)
    .in("status", ["open", "closed"]);
  if (error) {
    if (error.code === "23514") {
      throw roomFinalisedError("The draw is complete. Registration can no longer be changed.");
    }
    throw serverError();
  }

  const updated = await getRoomById(room.id);
  if (!updated) throw serverError();
  if (updated.status === "finalised") {
    throw roomFinalisedError("The draw is complete. Registration can no longer be changed.");
  }
  return buildOrganizerRoom(updated);
}

export async function addConstraint(
  token: string | undefined,
  rawInput: unknown,
): Promise<OrganizerRoom> {
  const input = parseConstraintInput(rawInput);
  await assertOrganizer(token);
  const room = await ensureRoom();
  assertCanEditRules(room);
  await assertConstraintInput(room, input);

  const { error } = await getSupabaseAdmin().from("constraints").insert({
    room_id: room.id,
    giver_id: input.giverId,
    recipient_id: input.recipientId,
    rule_type: input.kind,
  });
  if (error) throw constraintWriteError(error);
  return buildOrganizerRoom(room);
}

export async function updateConstraint(
  token: string | undefined,
  constraintId: string,
  rawInput: unknown,
): Promise<OrganizerRoom> {
  const input = parseConstraintInput(rawInput);
  await assertOrganizer(token);
  const room = await ensureRoom();
  assertCanEditRules(room);
  if (!isUuid(constraintId)) {
    throw new ServiceError("CONSTRAINT_NOT_FOUND", "That rule no longer exists.");
  }
  await assertConstraintInput(room, input);

  const { data, error } = await getSupabaseAdmin()
    .from("constraints")
    .update({
      rule_type: input.kind,
      giver_id: input.giverId,
      recipient_id: input.recipientId,
    })
    .eq("id", constraintId)
    .eq("room_id", room.id)
    .select("id");
  if (error) throw constraintWriteError(error);
  if (!Array.isArray(data) || data.length === 0) {
    throw new ServiceError("CONSTRAINT_NOT_FOUND", "That rule no longer exists.");
  }
  return buildOrganizerRoom(room);
}

export async function removeConstraint(
  token: string | undefined,
  constraintId: string,
): Promise<OrganizerRoom> {
  await assertOrganizer(token);
  const room = await ensureRoom();
  assertCanEditRules(room);
  if (!isUuid(constraintId)) {
    throw new ServiceError("CONSTRAINT_NOT_FOUND", "That rule no longer exists.");
  }

  const { data, error } = await getSupabaseAdmin()
    .from("constraints")
    .delete()
    .eq("id", constraintId)
    .eq("room_id", room.id)
    .select("id");
  if (error) {
    if (error.code === "23514" && isFinalisedTriggerError(error)) throw roomFinalisedError();
    throw serverError();
  }
  if (!Array.isArray(data) || data.length === 0) {
    throw new ServiceError("CONSTRAINT_NOT_FOUND", "That rule no longer exists.");
  }
  return buildOrganizerRoom(room);
}

/**
 * Removes one participant before the draw is finalised. Rules referencing the
 * participant and that participant's sessions are removed atomically by the
 * service_role-only remove_participant RPC (migration 0003).
 */
export async function removeParticipant(
  token: string | undefined,
  participantId: string,
): Promise<OrganizerRoom> {
  await assertOrganizer(token);
  const room = await ensureRoom();
  if (room.status === "finalised") {
    throw roomFinalisedError("The draw is complete. Participants can no longer be removed.");
  }
  if (!isUuid(participantId)) {
    throw new ServiceError("INVALID_INPUT", "That person is no longer in the group.");
  }
  const participants = await listParticipants(room.id);
  if (!participants.some((participant) => participant.id === participantId)) {
    throw new ServiceError("INVALID_INPUT", "That person is no longer in the group.");
  }

  const { error } = await getSupabaseAdmin().rpc("remove_participant", {
    p_room_id: room.id,
    p_participant_id: participantId,
  });
  if (error) {
    const message = error.message ?? "";
    if (message.includes("ROOM_FINALISED")) {
      throw roomFinalisedError("The draw is complete. Participants can no longer be removed.");
    }
    if (message.includes("PARTICIPANT_NOT_FOUND")) {
      throw new ServiceError("INVALID_INPUT", "That person is no longer in the group.");
    }
    throw serverError();
  }

  return buildOrganizerRoom(room);
}

/* -------------------------------- Rescue ops -------------------------------- */

/**
 * Organiser-only: mints a 48-hour one-time rescue link for one participant.
 * Works in every room state (open, closed, finalised) and never reads or
 * returns assignment data. The token is bound to the participant's current
 * `recovery_code_hash`, which is never exposed.
 */
export async function createRescueLink(
  token: string | undefined,
  participantId: string,
  siteOrigin: string,
): Promise<{ url: string }> {
  await assertOrganizer(token);
  const room = await ensureRoom();
  if (!isUuid(participantId)) {
    throw new ServiceError("INVALID_INPUT", "That person is no longer in the group.");
  }

  const { data, error } = await getSupabaseAdmin()
    .from("participants")
    .select("id, room_id, recovery_code_hash")
    .eq("id", participantId)
    .eq("room_id", room.id)
    .maybeSingle();
  if (error) throw serverError();
  const participant = data as Pick<ParticipantRow, "id" | "room_id" | "recovery_code_hash"> | null;
  if (!participant) {
    throw new ServiceError("INVALID_INPUT", "That person is no longer in the group.");
  }

  const rescueToken = createRescueToken({
    roomId: room.id,
    participantId: participant.id,
    recoveryCodeHash: participant.recovery_code_hash,
    key: getRecoveryKey(),
  });
  const base = siteOrigin.replace(/\/+$/, "");
  return { url: `${base}/rescue?t=${encodeURIComponent(rescueToken)}` };
}

export interface RedeemRescueOutcome {
  token: string;
}

/**
 * Participant rescue redemption. Strictly one-time and race-safe: the deployed
 * `rotate_recovery` RPC locks the participant row, compares the expected hash,
 * rotates it to a fresh random value, revokes old sessions, and inserts the
 * new session atomically. The link becomes invalid immediately afterwards.
 */
export async function redeemRescueLink(
  rawToken: unknown,
  ipHash: string,
): Promise<RedeemRescueOutcome> {
  void ipHash; // Rate limiting is enforced at the route before calling this.
  const parsed = parseRescueToken(rawToken);
  if (!parsed || typeof rawToken !== "string") throw rescueLinkInvalidError();

  const room = await ensureRoom();
  const recoveryKey = getRecoveryKey();

  const { data, error } = await getSupabaseAdmin()
    .from("participants")
    .select("id, room_id, recovery_code_hash")
    .eq("id", parsed.participantId)
    .eq("room_id", room.id)
    .maybeSingle();
  if (error) throw serverError();
  const participant = data as Pick<ParticipantRow, "id" | "room_id" | "recovery_code_hash"> | null;
  if (!participant) throw rescueLinkInvalidError();

  const valid = verifyRescueToken(rawToken, {
    roomId: room.id,
    participantId: participant.id,
    expiresAtSeconds: parsed.expiresAtSeconds,
    recoveryCodeHash: participant.recovery_code_hash,
    key: recoveryKey,
  });
  if (!valid) throw rescueLinkInvalidError();

  const newToken = randomToken(32);
  const expiresAt = new Date(Date.now() + PARTICIPANT_SESSION_SECONDS * 1000).toISOString();

  const { error: rotateError } = await getSupabaseAdmin().rpc("rotate_recovery", {
    p_participant_id: participant.id,
    p_room_id: room.id,
    p_expected_hash: participant.recovery_code_hash,
    p_new_hash: hashRecoveryCode(randomToken(32), recoveryKey),
    p_token_hash: sha256(newToken),
    p_expires_at: expiresAt,
  });

  if (rotateError) {
    const message = rotateError.message ?? "";
    if (
      message.includes("RECOVERY_MISMATCH") ||
      message.includes("Invalid recovery input") ||
      rotateError.code === "23514" ||
      rotateError.code === "22023"
    ) {
      throw rescueLinkInvalidError();
    }
    throw serverError();
  }

  return { token: newToken };
}

export async function startDraw(token: string | undefined): Promise<{ finalisedAt: string }> {
  await assertOrganizer(token);
  const room = await ensureRoom();
  if (room.status === "finalised") {
    throw alreadyFinalisedError();
  }
  if (room.status !== "closed") {
    throw roomNotClosedError();
  }

  const [participants, constraints] = await Promise.all([
    listParticipants(room.id),
    listConstraints(room.id),
  ]);

  if (participants.length < MIN_DRAW_PARTICIPANTS) {
    throw new ServiceError(
      "INFEASIBLE",
      "At least two people are needed before a draw can take place.",
      ["A group needs at least two people before a draw can take place."],
    );
  }

  const engineParticipants = toEngineParticipants(participants);
  const engineConstraints = toEngineConstraints(constraints);
  const validation = validateEngineConstraints(engineParticipants, engineConstraints);
  if (!validation.feasible) {
    throw new ServiceError(
      "INFEASIBLE",
      "These rules can’t work together yet. Adjust them and try again.",
      validation.reasons,
    );
  }

  let mapping: Map<string, string>;
  try {
    mapping = generateEngineAssignment(engineParticipants, engineConstraints);
  } catch {
    throw new ServiceError("SERVER_ERROR", "Draw verification failed. Nothing was saved.");
  }

  const proposed = Array.from(mapping.entries()).map(([giverId, recipientId]) => ({
    giver_id: giverId,
    recipient_id: recipientId,
  }));

  // Database validates invariants again and commits atomically.
  const { data, error } = await getSupabaseAdmin().rpc("finalize_room_draw", {
    p_room_id: room.id,
    p_assignments: proposed,
  });
  if (error) {
    const message = error.message ?? "";
    if (message.includes("ALREADY_FINALISED")) throw alreadyFinalisedError();
    if (message.includes("ROOM_NOT_CLOSED")) {
      throw new ServiceError("ROOM_NOT_CLOSED", "Close registration before starting the draw.");
    }
    throw new ServiceError("SERVER_ERROR", "Draw verification failed. Nothing was saved.");
  }

  const result = (data ?? {}) as { finalised_at?: unknown };
  if (typeof result.finalised_at !== "string") {
    throw new ServiceError("SERVER_ERROR", "Draw verification failed. Nothing was saved.");
  }
  return { finalisedAt: result.finalised_at };
}

export { parseConstraintInput };
