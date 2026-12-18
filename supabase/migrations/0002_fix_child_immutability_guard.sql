-- Christmas Friend 2026 — follow-up migration
-- Migration: 0002_fix_child_immutability_guard
--
-- Fix: the shared child immutability trigger function referenced
-- NEW.recovery_code_hash on every table it guards. PL/pgSQL resolved that field
-- for assignments rows too, so stamping assignments.revealed_at after
-- finalisation failed with 42703 "record new has no field recovery_code_hash".
--
-- This replaces the function with a per-table branch so NEW fields are only
-- resolved for the table actually being updated. Behaviour is otherwise
-- identical to 0001:
--   * participants  -> only recovery_code_hash may rotate after finalisation
--   * constraints   -> fully frozen after finalisation
--   * assignments   -> only a one-time NULL -> timestamp revealed_at stamp is
--                      allowed; all other writes are rejected
--
-- Apply this file in the Supabase SQL Editor (or run it as a versioned
-- migration). It is idempotent: CREATE OR REPLACE keeps the existing trigger
-- bindings and the existing service_role privileges.

CREATE OR REPLACE FUNCTION public.finalised_room_child_immutability_guard()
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

REVOKE ALL ON FUNCTION public.finalised_room_child_immutability_guard()
  FROM PUBLIC, anon, authenticated, service_role;
