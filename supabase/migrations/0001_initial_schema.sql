-- Christmas Friend 2026 — initial Supabase PostgreSQL schema (single private group)
-- Migration: 0001_initial_schema
-- Target: PostgreSQL 17 (Supabase)
--
-- Product: one private group ("Aliyan maar and Aliyathikal") with a single
-- room row. There is no invite-code or multi-room flow.
--
-- Security model
--   * Supabase is accessed ONLY from trusted Next.js server code using the
--     server-only secret key (service_role). There is no browser Supabase client.
--   * Every table has Row Level Security enabled with ZERO policies for the
--     client roles (anon, authenticated), so the Data API exposes nothing.
--   * All privileges are revoked from PUBLIC, anon and authenticated on tables,
--     sequences and functions in schema public. Only service_role receives the
--     least privileges the server needs.
--   * Post-finalisation immutability is enforced by database triggers, never by
--     the UI alone. After finalisation:
--       - rooms.status / rooms.finalised_at are frozen and the room cannot be
--         deleted;
--       - participants, constraints and assignments cannot be inserted, updated
--         or deleted, with exactly two intentional exceptions:
--           1. a participant's recovery_code_hash may be rotated (recovery on a
--              new device must keep working after the draw), and
--           2. assignments.revealed_at may be stamped once (NULL -> timestamp).
--   * Multi-step mutations are atomic RPCs:
--       - public.ensure_room(slug, name)
--       - public.join_group(...)
--       - public.rotate_recovery(...)
--       - public.finalize_room_draw(room_id, assignments)
--       - public.rate_limit_hit / rate_limit_peek / rate_limit_clear
--   * No participant names, organiser rules or assignments are stored in this
--     file; everything participant-specific lives only in database rows.
--
-- This migration is authored for versioned application and for running in the
-- Supabase SQL Editor. It is NOT applied by authoring it.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

CREATE TABLE public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  status text NOT NULL,
  finalised_at timestamptz,
  max_participants integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rooms_slug_not_empty CHECK (char_length(slug) BETWEEN 1 AND 80),
  CONSTRAINT rooms_name_not_empty CHECK (char_length(name) BETWEEN 1 AND 120),
  CONSTRAINT rooms_max_participants_check CHECK (max_participants BETWEEN 2 AND 100),
  CONSTRAINT rooms_status_check CHECK (status IN ('open', 'closed', 'finalised')),
  CONSTRAINT rooms_finalised_at_check CHECK ((status = 'finalised') = (finalised_at IS NOT NULL))
);

CREATE TABLE public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms (id) ON DELETE CASCADE,
  display_name text NOT NULL,
  normalized_name text NOT NULL,
  recovery_code_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT participants_display_name_not_empty CHECK (char_length(display_name) BETWEEN 1 AND 80),
  CONSTRAINT participants_normalized_name_not_empty CHECK (char_length(normalized_name) BETWEEN 1 AND 80),
  CONSTRAINT participants_recovery_hash_not_empty CHECK (char_length(recovery_code_hash) BETWEEN 32 AND 128),
  CONSTRAINT participants_room_normalized_name_key UNIQUE (room_id, normalized_name)
);

CREATE TABLE public.participant_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants (id) ON DELETE CASCADE,
  room_id uuid NOT NULL REFERENCES public.rooms (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CONSTRAINT participant_sessions_token_hash_check CHECK (char_length(token_hash) = 64)
);

CREATE TABLE public.organizer_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CONSTRAINT organizer_sessions_token_hash_check CHECK (char_length(token_hash) = 64)
);

CREATE TABLE public.constraints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms (id) ON DELETE CASCADE,
  giver_id uuid NOT NULL REFERENCES public.participants (id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.participants (id) ON DELETE CASCADE,
  rule_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT constraints_rule_type_check CHECK (rule_type IN ('fixed', 'forbidden')),
  CONSTRAINT constraints_no_self_check CHECK (giver_id <> recipient_id),
  CONSTRAINT constraints_room_giver_recipient_key UNIQUE (room_id, giver_id, recipient_id)
);

CREATE TABLE public.assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms (id) ON DELETE CASCADE,
  giver_id uuid NOT NULL REFERENCES public.participants (id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.participants (id) ON DELETE CASCADE,
  revealed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignments_no_self_check CHECK (giver_id <> recipient_id),
  CONSTRAINT assignments_room_giver_key UNIQUE (room_id, giver_id),
  CONSTRAINT assignments_room_recipient_key UNIQUE (room_id, recipient_id)
);

CREATE TABLE public.rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  window_seconds integer NOT NULL,
  count integer NOT NULL DEFAULT 0,
  last_hit_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rate_limits_key_check CHECK (char_length(key) BETWEEN 1 AND 200),
  CONSTRAINT rate_limits_window_check CHECK (window_seconds BETWEEN 1 AND 86400),
  CONSTRAINT rate_limits_count_check CHECK (count >= 0)
);

CREATE INDEX participants_room_id_idx ON public.participants (room_id);
CREATE INDEX participant_sessions_participant_id_idx ON public.participant_sessions (participant_id);
CREATE INDEX participant_sessions_room_id_idx ON public.participant_sessions (room_id);
CREATE INDEX organizer_sessions_expires_at_idx ON public.organizer_sessions (expires_at);
CREATE INDEX constraints_room_id_idx ON public.constraints (room_id);
CREATE INDEX assignments_room_id_idx ON public.assignments (room_id);

-- ---------------------------------------------------------------------------
-- 2. Row Level Security: enabled everywhere, zero client policies
-- ---------------------------------------------------------------------------

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participant_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizer_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.constraints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Intentionally zero row-level security policies are defined. With RLS enabled
-- and no policies, anon/authenticated get zero rows and cannot write; combined
-- with the revoked table privileges below, client roles cannot touch any table
-- in this schema.

-- ---------------------------------------------------------------------------
-- 3. Immutability guards
-- ---------------------------------------------------------------------------

-- Rooms: status may move open -> closed -> finalised, but a finalised room can
-- never change status or finalised_at and can never be deleted (which would
-- otherwise cascade-delete immutable participants/constraints/assignments).
-- Identity fields (slug/name/created_at/max_participants) never change.
CREATE FUNCTION public.rooms_immutability_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status = 'finalised'
       AND coalesce(current_setting('app.test_purge', true), '') <> 'test-purge'
    THEN
      RAISE EXCEPTION 'Finalised rooms cannot be deleted'
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;

  -- TG_OP = 'UPDATE'
  IF NEW.slug IS DISTINCT FROM OLD.slug
     OR NEW.name IS DISTINCT FROM OLD.name
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.max_participants IS DISTINCT FROM OLD.max_participants
  THEN
    RAISE EXCEPTION 'Room identity fields cannot be changed'
      USING ERRCODE = 'check_violation';
  END IF;

  IF OLD.status = 'finalised' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'A finalised room cannot change status'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.finalised_at IS DISTINCT FROM OLD.finalised_at THEN
      RAISE EXCEPTION 'finalised_at cannot be modified once set'
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status = 'finalised' THEN
    IF OLD.status <> 'closed' THEN
      RAISE EXCEPTION 'Only a closed room can be finalised'
        USING ERRCODE = 'check_violation';
    END IF;
    IF OLD.finalised_at IS NOT NULL OR NEW.finalised_at IS NULL THEN
      RAISE EXCEPTION 'Finalising a room requires setting finalised_at exactly once'
        USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.finalised_at IS DISTINCT FROM OLD.finalised_at THEN
    RAISE EXCEPTION 'finalised_at can only be set when finalising a room'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

-- Participants, constraints and assignments: once the parent room is
-- 'finalised', INSERT/UPDATE/DELETE are blocked except for the two intentional
-- exceptions described in the header (recovery hash rotation and one-time
-- assignment revealed_at stamping). The test-purge GUC is only set inside the
-- service_role-only purge_test_room() RPC for slugs starting with 'test-'.
CREATE FUNCTION public.finalised_room_child_immutability_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_room_id uuid;
  v_room_status text;
  v_test_purge boolean := coalesce(current_setting('app.test_purge', true), '') = 'test-purge';
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_room_id := NEW.room_id;
  ELSIF TG_OP = 'DELETE' THEN
    v_room_id := OLD.room_id;
  ELSE
    v_room_id := OLD.room_id;
    IF NEW.room_id IS DISTINCT FROM OLD.room_id THEN
      RAISE EXCEPTION 'room_id cannot be changed on %', TG_TABLE_NAME
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  SELECT r.status INTO v_room_status
  FROM public.rooms AS r
  WHERE r.id = v_room_id;

  IF v_room_status = 'finalised' THEN
    IF v_test_purge AND TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;

    -- Branch per table: PL/pgSQL resolves NEW fields only inside the branch
    -- that actually runs for that table (an assignments row has no
    -- recovery_code_hash column, and a participants row has no revealed_at).
    IF TG_TABLE_NAME = 'participants' THEN
      -- Exception 1: recovery code hash rotation on an existing participant.
      IF TG_OP = 'UPDATE'
         AND NEW.recovery_code_hash IS DISTINCT FROM OLD.recovery_code_hash
         AND NEW.id IS NOT DISTINCT FROM OLD.id
         AND NEW.room_id IS NOT DISTINCT FROM OLD.room_id
         AND NEW.display_name IS NOT DISTINCT FROM OLD.display_name
         AND NEW.normalized_name IS NOT DISTINCT FROM OLD.normalized_name
         AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
      THEN
        RETURN NEW;
      END IF;
    ELSIF TG_TABLE_NAME = 'assignments' THEN
      -- Exception 2: one-time reveal stamp on an assignment.
      IF TG_OP = 'UPDATE'
         AND OLD.revealed_at IS NULL
         AND NEW.revealed_at IS NOT NULL
         AND NEW.id IS NOT DISTINCT FROM OLD.id
         AND NEW.room_id IS NOT DISTINCT FROM OLD.room_id
         AND NEW.giver_id IS NOT DISTINCT FROM OLD.giver_id
         AND NEW.recipient_id IS NOT DISTINCT FROM OLD.recipient_id
         AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
      THEN
        RETURN NEW;
      END IF;
    END IF;

    RAISE EXCEPTION 'Cannot % % once the parent room is finalised', lower(TG_OP), TG_TABLE_NAME
      USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER rooms_immutability_guard_trigger
BEFORE UPDATE OR DELETE ON public.rooms
FOR EACH ROW EXECUTE FUNCTION public.rooms_immutability_guard();

CREATE TRIGGER participants_immutability_guard_trigger
BEFORE INSERT OR UPDATE OR DELETE ON public.participants
FOR EACH ROW EXECUTE FUNCTION public.finalised_room_child_immutability_guard();

CREATE TRIGGER constraints_immutability_guard_trigger
BEFORE INSERT OR UPDATE OR DELETE ON public.constraints
FOR EACH ROW EXECUTE FUNCTION public.finalised_room_child_immutability_guard();

CREATE TRIGGER assignments_immutability_guard_trigger
BEFORE INSERT OR UPDATE OR DELETE ON public.assignments
FOR EACH ROW EXECUTE FUNCTION public.finalised_room_child_immutability_guard();

-- ---------------------------------------------------------------------------
-- 4. Atomic single-group room bootstrap
-- ---------------------------------------------------------------------------

-- Returns the room row for p_slug, creating it atomically on first use.
-- p_slug is a public internal identifier (never a secret, never a credential).
CREATE FUNCTION public.ensure_room(p_slug text, p_name text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
BEGIN
  IF p_slug IS NULL OR char_length(p_slug) NOT BETWEEN 1 AND 80 THEN
    RAISE EXCEPTION 'Invalid room slug' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF p_name IS NULL OR char_length(p_name) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'Invalid room name' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  INSERT INTO public.rooms (slug, name, status)
  VALUES (p_slug, p_name, 'open')
  ON CONFLICT (slug) DO NOTHING;

  SELECT r.* INTO v_room FROM public.rooms AS r WHERE r.slug = p_slug;

  RETURN jsonb_build_object(
    'id', v_room.id,
    'slug', v_room.slug,
    'name', v_room.name,
    'status', v_room.status,
    'finalised_at', v_room.finalised_at,
    'max_participants', v_room.max_participants,
    'created_at', v_room.created_at
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. Atomic participant registration + session issue
-- ---------------------------------------------------------------------------

-- Locks the room row, verifies it is open and has capacity, inserts the
-- participant and its session in one transaction. Duplicate normalised names
-- surface as unique_violation (23505). Closed/full surface as check_violation
-- with the tokens ROOM_CLOSED / ROOM_FULL in the message for the server to map.
CREATE FUNCTION public.join_group(
  p_room_id uuid,
  p_display_name text,
  p_normalized_name text,
  p_recovery_hash text,
  p_token_hash text,
  p_expires_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_count integer;
  v_participant_id uuid;
  v_created_at timestamptz;
BEGIN
  IF p_room_id IS NULL
     OR p_display_name IS NULL OR char_length(p_display_name) NOT BETWEEN 1 AND 80
     OR p_normalized_name IS NULL OR char_length(p_normalized_name) NOT BETWEEN 1 AND 80
     OR p_recovery_hash IS NULL OR char_length(p_recovery_hash) NOT BETWEEN 32 AND 128
     OR p_token_hash IS NULL OR char_length(p_token_hash) <> 64
     OR p_expires_at IS NULL
  THEN
    RAISE EXCEPTION 'Invalid registration input' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  -- Serialises joins against registration closing and the capacity check.
  SELECT r.* INTO v_room FROM public.rooms AS r WHERE r.id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room does not exist' USING ERRCODE = 'no_data_found';
  END IF;

  IF v_room.status <> 'open' THEN
    RAISE EXCEPTION 'ROOM_CLOSED' USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*) INTO v_count FROM public.participants AS p WHERE p.room_id = p_room_id;
  IF v_count >= v_room.max_participants THEN
    RAISE EXCEPTION 'ROOM_FULL' USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.participants (room_id, display_name, normalized_name, recovery_code_hash)
  VALUES (p_room_id, p_display_name, p_normalized_name, p_recovery_hash)
  RETURNING id, created_at INTO v_participant_id, v_created_at;

  INSERT INTO public.participant_sessions (participant_id, room_id, token_hash, expires_at)
  VALUES (v_participant_id, p_room_id, p_token_hash, p_expires_at);

  RETURN jsonb_build_object(
    'participant_id', v_participant_id,
    'created_at', v_created_at
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 6. Atomic one-time recovery rotation
-- ---------------------------------------------------------------------------

-- Consumes the current recovery hash, rotates it, revokes every existing
-- session for the participant, and issues one fresh session. If another
-- rotation won the race, the expected-hash match fails and RECOVERY_MISMATCH is
-- raised so the old code can never be used twice.
CREATE FUNCTION public.rotate_recovery(
  p_participant_id uuid,
  p_room_id uuid,
  p_expected_hash text,
  p_new_hash text,
  p_token_hash text,
  p_expires_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_participant public.participants%ROWTYPE;
BEGIN
  IF p_participant_id IS NULL OR p_room_id IS NULL
     OR p_expected_hash IS NULL OR p_new_hash IS NULL
     OR p_token_hash IS NULL OR char_length(p_token_hash) <> 64
     OR p_expires_at IS NULL
  THEN
    RAISE EXCEPTION 'Invalid recovery input' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT p.* INTO v_participant
  FROM public.participants AS p
  WHERE p.id = p_participant_id AND p.room_id = p_room_id
  FOR UPDATE;

  IF NOT FOUND OR v_participant.recovery_code_hash <> p_expected_hash THEN
    RAISE EXCEPTION 'RECOVERY_MISMATCH' USING ERRCODE = 'check_violation';
  END IF;

  -- Triggers allow only recovery_code_hash to change after finalisation.
  UPDATE public.participants
  SET recovery_code_hash = p_new_hash
  WHERE id = p_participant_id;

  UPDATE public.participant_sessions
  SET revoked_at = now()
  WHERE participant_id = p_participant_id AND revoked_at IS NULL;

  INSERT INTO public.participant_sessions (participant_id, room_id, token_hash, expires_at)
  VALUES (p_participant_id, p_room_id, p_token_hash, p_expires_at);

  RETURN jsonb_build_object('participant_id', p_participant_id);
END;
$$;

-- ---------------------------------------------------------------------------
-- 7. Atomic draw finalisation RPC
-- ---------------------------------------------------------------------------
-- public.finalize_room_draw(p_room_id uuid, p_assignments jsonb)
--
-- p_assignments must be a JSON array of objects, each with exactly two
-- canonical UUID strings:
--   [{"giver_id": "<uuid>", "recipient_id": "<uuid>"}, ...]
--
-- Atomically:
--   1. Locks the room row FOR UPDATE (serialises concurrent finalisations).
--   2. Verifies the room exists and status = 'closed'.
--   3. Verifies p_assignments is a complete 1-to-1 permutation of ALL room
--      participants, no self-assignments and no outsiders.
--   4. Verifies every 'fixed' constraint is satisfied and no 'forbidden'
--      constraint is violated.
--   5. Inserts the assignments and marks the room 'finalised' with
--      finalised_at = now().
-- Any failure raises and rolls the whole transaction back, so a partial or
-- invalid draw can never be committed.
CREATE FUNCTION public.finalize_room_draw(p_room_id uuid, p_assignments jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_finalised_at timestamptz := now();
  v_participant_count integer;
  v_assignment_count integer;
  v_distinct_giver_count integer;
  v_distinct_recipient_count integer;
  v_self_assignment_count integer;
  v_invalid_giver_count integer;
  v_invalid_recipient_count integer;
  v_fixed_unsatisfied integer;
  v_forbidden_violations integer;
BEGIN
  IF p_room_id IS NULL THEN
    RAISE EXCEPTION 'p_room_id is required' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT r.* INTO v_room FROM public.rooms AS r WHERE r.id = p_room_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room does not exist' USING ERRCODE = 'no_data_found';
  END IF;

  IF v_room.status = 'finalised' THEN
    RAISE EXCEPTION 'ALREADY_FINALISED' USING ERRCODE = 'check_violation';
  END IF;

  IF v_room.status <> 'closed' THEN
    RAISE EXCEPTION 'ROOM_NOT_CLOSED' USING ERRCODE = 'check_violation';
  END IF;

  IF p_assignments IS NULL OR jsonb_typeof(p_assignments) <> 'array' THEN
    RAISE EXCEPTION 'p_assignments must be a JSON array' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  -- Strict shape validation: each item is an object with exactly the two
  -- canonical UUID strings giver_id and recipient_id, and nothing else.
  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_assignments) AS e(value)
    WHERE CASE
      WHEN jsonb_typeof(e.value) <> 'object' THEN true
      WHEN NOT (e.value ? 'giver_id' AND e.value ? 'recipient_id') THEN true
      WHEN (e.value - 'giver_id' - 'recipient_id') <> '{}'::jsonb THEN true
      WHEN jsonb_typeof(e.value -> 'giver_id') <> 'string' THEN true
      WHEN jsonb_typeof(e.value -> 'recipient_id') <> 'string' THEN true
      WHEN (e.value ->> 'giver_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN true
      WHEN (e.value ->> 'recipient_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN true
      ELSE false
    END
  ) THEN
    RAISE EXCEPTION 'p_assignments contains malformed entries'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT count(*) INTO v_participant_count
  FROM public.participants AS p WHERE p.room_id = p_room_id;

  IF v_participant_count < 2 THEN
    RAISE EXCEPTION 'Room needs at least two participants to finalise a draw'
      USING ERRCODE = 'check_violation';
  END IF;

  WITH proposed AS (
    SELECT (e.value ->> 'giver_id')::uuid AS giver_id,
           (e.value ->> 'recipient_id')::uuid AS recipient_id
    FROM jsonb_array_elements(p_assignments) AS e(value)
  ),
  room_participants AS (
    SELECT p.id FROM public.participants AS p WHERE p.room_id = p_room_id
  )
  SELECT
    (SELECT count(*) FROM proposed),
    (SELECT count(*) FROM proposed AS a WHERE a.giver_id = a.recipient_id),
    (SELECT count(*) FROM proposed AS a
       WHERE NOT EXISTS (SELECT 1 FROM room_participants AS rp WHERE rp.id = a.giver_id)),
    (SELECT count(*) FROM proposed AS a
       WHERE NOT EXISTS (SELECT 1 FROM room_participants AS rp WHERE rp.id = a.recipient_id)),
    (SELECT count(DISTINCT a.giver_id) FROM proposed AS a),
    (SELECT count(DISTINCT a.recipient_id) FROM proposed AS a)
  INTO
    v_assignment_count,
    v_self_assignment_count,
    v_invalid_giver_count,
    v_invalid_recipient_count,
    v_distinct_giver_count,
    v_distinct_recipient_count;

  IF v_self_assignment_count > 0 THEN
    RAISE EXCEPTION 'Draw contains a self-assignment' USING ERRCODE = 'check_violation';
  END IF;

  IF v_invalid_giver_count > 0 OR v_invalid_recipient_count > 0 THEN
    RAISE EXCEPTION 'Draw references a participant outside this room' USING ERRCODE = 'check_violation';
  END IF;

  IF v_assignment_count <> v_participant_count
     OR v_distinct_giver_count <> v_participant_count
     OR v_distinct_recipient_count <> v_participant_count
  THEN
    RAISE EXCEPTION 'Draw must assign every participant exactly once as giver and once as recipient'
      USING ERRCODE = 'check_violation';
  END IF;

  -- Every 'fixed' constraint must be present in the proposed mapping.
  SELECT count(*) INTO v_fixed_unsatisfied
  FROM public.constraints AS c
  WHERE c.room_id = p_room_id
    AND c.rule_type = 'fixed'
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(p_assignments) AS e(value)
      WHERE (e.value ->> 'giver_id')::uuid = c.giver_id
        AND (e.value ->> 'recipient_id')::uuid = c.recipient_id
    );

  IF v_fixed_unsatisfied > 0 THEN
    RAISE EXCEPTION 'Draw does not satisfy all fixed constraints' USING ERRCODE = 'check_violation';
  END IF;

  -- No proposed pairing may match a 'forbidden' constraint.
  SELECT count(*) INTO v_forbidden_violations
  FROM public.constraints AS c
  JOIN jsonb_array_elements(p_assignments) AS e(value)
    ON (e.value ->> 'giver_id')::uuid = c.giver_id
   AND (e.value ->> 'recipient_id')::uuid = c.recipient_id
  WHERE c.room_id = p_room_id
    AND c.rule_type = 'forbidden';

  IF v_forbidden_violations > 0 THEN
    RAISE EXCEPTION 'Draw violates a forbidden constraint' USING ERRCODE = 'check_violation';
  END IF;

  -- Insert while the room is still 'closed'; the room lock and transaction
  -- make this atomic with the status update below.
  INSERT INTO public.assignments (room_id, giver_id, recipient_id)
  SELECT p_room_id,
         (e.value ->> 'giver_id')::uuid,
         (e.value ->> 'recipient_id')::uuid
  FROM jsonb_array_elements(p_assignments) AS e(value);

  UPDATE public.rooms AS r
  SET status = 'finalised',
      finalised_at = v_finalised_at
  WHERE r.id = p_room_id
    AND r.status = 'closed';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ROOM_NOT_CLOSED' USING ERRCODE = 'check_violation';
  END IF;

  RETURN jsonb_build_object(
    'room_id', p_room_id,
    'status', 'finalised',
    'assignment_count', v_assignment_count,
    'finalised_at', v_finalised_at
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 8. Atomic rate-limiting RPCs
-- ---------------------------------------------------------------------------
-- rate_limit_hit: atomic upsert + row lock. When p_limit is supplied it is a
-- capped counter (returns allowed=false once count >= limit, without
-- incrementing); when p_limit is NULL it is an uncapped counter that always
-- increments (used for failure counters and burst timestamps).
CREATE FUNCTION public.rate_limit_hit(
  p_key text,
  p_window_seconds integer,
  p_limit integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := now();
  v_row public.rate_limits%ROWTYPE;
  v_end timestamptz;
  v_retry integer;
BEGIN
  IF p_key IS NULL OR char_length(p_key) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Invalid rate limit key' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF p_window_seconds IS NULL OR p_window_seconds NOT BETWEEN 1 AND 86400 THEN
    RAISE EXCEPTION 'Invalid rate limit window' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF p_limit IS NOT NULL AND (p_limit < 0 OR p_limit > 1000000) THEN
    RAISE EXCEPTION 'Invalid rate limit limit' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  INSERT INTO public.rate_limits (key, window_start, window_seconds, count, last_hit_at)
  VALUES (p_key, v_now, p_window_seconds, 0, v_now)
  ON CONFLICT (key) DO NOTHING;

  SELECT * INTO v_row FROM public.rate_limits WHERE key = p_key FOR UPDATE;

  v_end := v_row.window_start + make_interval(secs => v_row.window_seconds);
  IF v_end <= v_now OR v_row.window_seconds <> p_window_seconds THEN
    v_row.window_start := v_now;
    v_row.window_seconds := p_window_seconds;
    v_row.count := 0;
    v_end := v_now + make_interval(secs => p_window_seconds);
  END IF;

  IF p_limit IS NOT NULL AND v_row.count >= p_limit THEN
    v_retry := greatest(1, ceil(extract(epoch FROM (v_end - v_now)))::integer);
    UPDATE public.rate_limits
    SET window_start = v_row.window_start,
        window_seconds = v_row.window_seconds,
        count = v_row.count,
        last_hit_at = v_row.last_hit_at
    WHERE key = p_key;
    RETURN jsonb_build_object(
      'allowed', false,
      'count', v_row.count,
      'retry_after_seconds', v_retry,
      'last_hit_at', v_row.last_hit_at
    );
  END IF;

  v_row.count := v_row.count + 1;
  v_row.last_hit_at := v_now;

  UPDATE public.rate_limits
  SET window_start = v_row.window_start,
      window_seconds = v_row.window_seconds,
      count = v_row.count,
      last_hit_at = v_row.last_hit_at
  WHERE key = p_key;

  RETURN jsonb_build_object(
    'allowed', true,
    'count', v_row.count,
    'retry_after_seconds', 0,
    'last_hit_at', v_row.last_hit_at
  );
END;
$$;

-- rate_limit_peek: read the current window without incrementing. Expired rows
-- read as zero.
CREATE FUNCTION public.rate_limit_peek(p_key text, p_window_seconds integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := now();
  v_row public.rate_limits%ROWTYPE;
  v_end timestamptz;
BEGIN
  IF p_key IS NULL OR char_length(p_key) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Invalid rate limit key' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF p_window_seconds IS NULL OR p_window_seconds NOT BETWEEN 1 AND 86400 THEN
    RAISE EXCEPTION 'Invalid rate limit window' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT * INTO v_row FROM public.rate_limits WHERE key = p_key;
  IF NOT FOUND OR v_row.window_seconds <> p_window_seconds THEN
    RETURN jsonb_build_object(
      'count', 0,
      'retry_after_seconds', 0,
      'last_hit_at', NULL,
      'window_start', NULL
    );
  END IF;

  v_end := v_row.window_start + make_interval(secs => v_row.window_seconds);
  IF v_end <= v_now THEN
    RETURN jsonb_build_object(
      'count', 0,
      'retry_after_seconds', 0,
      'last_hit_at', NULL,
      'window_start', NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'count', v_row.count,
    'retry_after_seconds', greatest(1, ceil(extract(epoch FROM (v_end - v_now)))::integer),
    'last_hit_at', v_row.last_hit_at,
    'window_start', v_row.window_start
  );
END;
$$;

-- rate_limit_clear: reset a counter (called on successful passphrase/recovery).
CREATE FUNCTION public.rate_limit_clear(p_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_key IS NULL OR char_length(p_key) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Invalid rate limit key' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  DELETE FROM public.rate_limits WHERE key = p_key;
END;
$$;

-- ---------------------------------------------------------------------------
-- 9. Test-room purge helper (automated verification only)
-- ---------------------------------------------------------------------------
-- Deletes a room whose slug starts with 'test-' and all of its child rows,
-- bypassing the immutability triggers ONLY for the duration of this
-- transaction and ONLY for matching test slugs. The real single-group room
-- slug never starts with 'test-'. Execute is granted to service_role only.
CREATE FUNCTION public.purge_test_room(p_slug text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_slug IS NULL OR p_slug !~ '^test-[a-z0-9-]{1,60}$' THEN
    RAISE EXCEPTION 'Only test rooms can be purged' USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT r.id INTO v_id FROM public.rooms AS r WHERE r.slug = p_slug;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  PERFORM set_config('app.test_purge', 'test-purge', true);
  DELETE FROM public.assignments WHERE room_id = v_id;
  DELETE FROM public.constraints WHERE room_id = v_id;
  DELETE FROM public.participant_sessions WHERE room_id = v_id;
  DELETE FROM public.participants WHERE room_id = v_id;
  DELETE FROM public.rooms WHERE id = v_id;
  PERFORM set_config('app.test_purge', '', true);

  RETURN true;
END;
$$;

-- ---------------------------------------------------------------------------
-- 10. Strict privilege lockdown and least-privilege server grants
-- ---------------------------------------------------------------------------

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Future objects created in public by the migration role stay locked down.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- The server-only secret key maps to service_role. Least privilege only.
GRANT SELECT, UPDATE (status) ON TABLE public.rooms TO service_role;
GRANT SELECT ON TABLE public.participants TO service_role;
GRANT SELECT ON TABLE public.participant_sessions TO service_role;
-- DELETE lets server-side maintenance/verification remove revoked sessions it created.
GRANT SELECT, INSERT, UPDATE (revoked_at), DELETE ON TABLE public.organizer_sessions TO service_role;
GRANT SELECT, INSERT, UPDATE (rule_type, giver_id, recipient_id), DELETE ON TABLE public.constraints TO service_role;
GRANT SELECT, UPDATE (revealed_at) ON TABLE public.assignments TO service_role;
GRANT SELECT ON TABLE public.rate_limits TO service_role;

-- Trigger functions are fired by the database only and are never callable
-- directly by any role.
REVOKE ALL ON FUNCTION public.rooms_immutability_guard()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.finalised_room_child_immutability_guard()
  FROM PUBLIC, anon, authenticated, service_role;

-- RPCs are callable only by the server role.
REVOKE ALL ON FUNCTION public.ensure_room(text, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.join_group(uuid, text, text, text, text, timestamptz)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rotate_recovery(uuid, uuid, text, text, text, timestamptz)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finalize_room_draw(uuid, jsonb)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rate_limit_hit(text, integer, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rate_limit_peek(text, integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rate_limit_clear(text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_test_room(text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.ensure_room(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.join_group(uuid, text, text, text, text, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.rotate_recovery(uuid, uuid, text, text, text, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.finalize_room_draw(uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.rate_limit_hit(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.rate_limit_peek(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.rate_limit_clear(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_test_room(text) TO service_role;

-- ---------------------------------------------------------------------------
-- 11. Documentation
-- ---------------------------------------------------------------------------

COMMENT ON TABLE public.rooms IS
  'Single private group room. status open -> closed -> finalised is one-way; finalised rooms are frozen.';
COMMENT ON TABLE public.participants IS
  'Group participants. Only keyed/hashed recovery material is stored, never plaintext codes.';
COMMENT ON TABLE public.participant_sessions IS
  'Participant session tokens stored as SHA-256 hashes with expiry; revoked_at supports recovery rotation.';
COMMENT ON TABLE public.organizer_sessions IS
  'Organiser session IDs (hashed) backing the signed cf_organizer cookie; revoked_at supports logout.';
COMMENT ON TABLE public.constraints IS
  'Organiser-configured fixed/forbidden giver->recipient rules; confidential, server-only.';
COMMENT ON TABLE public.assignments IS
  'Finalised one-to-one giver->recipient mapping. Immutable once the room is finalised; only revealed_at may be stamped once.';
COMMENT ON TABLE public.rate_limits IS
  'Atomic server-side rate limiting counters keyed by salted hashes, never raw IPs.';
COMMENT ON FUNCTION public.finalize_room_draw(uuid, jsonb) IS
  'Atomically validates a complete constrained assignment matching and marks the room finalised. Raises and rolls back on any violation.';
COMMENT ON FUNCTION public.purge_test_room(text) IS
  'Automated-verification helper: deletes a room whose slug starts with test- and its child rows. Never usable for the real room.';
