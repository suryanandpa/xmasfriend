-- Christmas Friend 2026 — organiser controls migration
-- Migration: 0003_organizer_controls
--
-- Adds the service_role-only remove_participant(p_room_id, p_participant_id)
-- RPC used by the organiser control board (/northstar) to remove a participant
-- before the draw is finalised. In one transaction it:
--   * locks the room row and refuses removal once status = 'finalised';
--   * deletes any fixed/forbidden constraints that reference the participant;
--   * deletes that participant's sessions;
--   * deletes the participant row itself.
--
-- The existing finalised-room immutability triggers remain the final backstop.
-- No table grants change: service_role still has SELECT only on participants
-- and reaches this operation exclusively through the SECURITY DEFINER RPC.
--
-- Apply this file in the Supabase SQL Editor after 0001 and 0002. It is
-- idempotent: CREATE OR REPLACE keeps the function definition current and the
-- REVOKE/GRANT pair leaves EXECUTE granted to service_role only.

CREATE OR REPLACE FUNCTION public.remove_participant(
  p_room_id uuid,
  p_participant_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_constraints integer := 0;
BEGIN
  IF p_room_id IS NULL OR p_participant_id IS NULL THEN
    RAISE EXCEPTION 'Invalid participant removal request'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  SELECT r.* INTO v_room
  FROM public.rooms AS r
  WHERE r.id = p_room_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ROOM_NOT_FOUND' USING ERRCODE = 'no_data_found';
  END IF;

  IF v_room.status = 'finalised' THEN
    RAISE EXCEPTION 'ROOM_FINALISED' USING ERRCODE = 'check_violation';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.participants AS p
    WHERE p.id = p_participant_id
      AND p.room_id = p_room_id
  ) THEN
    RAISE EXCEPTION 'PARTICIPANT_NOT_FOUND' USING ERRCODE = 'no_data_found';
  END IF;

  DELETE FROM public.constraints AS c
  WHERE c.room_id = p_room_id
    AND (c.giver_id = p_participant_id OR c.recipient_id = p_participant_id);
  GET DIAGNOSTICS v_constraints = ROW_COUNT;

  DELETE FROM public.participant_sessions AS s
  WHERE s.participant_id = p_participant_id
    AND s.room_id = p_room_id;

  DELETE FROM public.participants AS p
  WHERE p.id = p_participant_id
    AND p.room_id = p_room_id;

  RETURN jsonb_build_object(
    'participant_id', p_participant_id,
    'constraints_removed', v_constraints
  );
END;
$$;

REVOKE ALL ON FUNCTION public.remove_participant(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_participant(uuid, uuid) TO service_role;

COMMENT ON FUNCTION public.remove_participant(uuid, uuid) IS
  'Organiser control: removes one participant, their sessions, and any constraints referencing them. Blocked once the room is finalised.';
