-- Prepared for SPM Premium (jogirmziqjlsttbbarcx). No purchase or access is granted by this file.
-- Separate schema and product identity leave Control and the central/Elite plans untouched.
BEGIN;

CREATE SCHEMA IF NOT EXISTS spm_vitality;
REVOKE ALL ON SCHEMA spm_vitality FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA spm_vitality TO service_role;

CREATE TABLE IF NOT EXISTS spm_vitality.entitlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  product_key text NOT NULL DEFAULT 'vitality' CHECK (product_key = 'vitality'),
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'revoked')),
  source_reference text NOT NULL UNIQUE CHECK (length(source_reference) BETWEEN 1 AND 180),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  CHECK (expires_at IS NULL OR expires_at > created_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS vitality_one_active_plan_per_user
  ON spm_vitality.entitlements(user_id) WHERE state = 'active';

CREATE TABLE IF NOT EXISTS spm_vitality.training_progress (
  entitlement_id uuid PRIMARY KEY REFERENCES spm_vitality.entitlements(id),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  state jsonb NOT NULL CHECK (jsonb_typeof(state) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE spm_vitality.entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE spm_vitality.training_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_vitality.entitlements, spm_vitality.training_progress FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON spm_vitality.entitlements, spm_vitality.training_progress TO service_role;

-- Invoker rights: only service_role can call or access these tables.
-- The Edge function obtains p_user from auth.getUser(token), never a request field.
CREATE OR REPLACE FUNCTION public.spm_vitality_training_read(p_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE eid uuid; r spm_vitality.training_progress%ROWTYPE;
BEGIN
  SELECT e.id INTO eid FROM spm_vitality.entitlements e
  WHERE e.user_id = p_user AND e.product_key = 'vitality' AND e.state = 'active'
    AND (e.expires_at IS NULL OR e.expires_at > now())
  FOR SHARE;
  IF eid IS NULL THEN RETURN NULL; END IF;
  INSERT INTO spm_vitality.training_progress(entitlement_id, state)
  VALUES (eid, '{"day":1,"completed":[],"cycleStatus":"active","answers":{},"safety":"none","flags":[],"checkins":[],"daily":{},"modules":{},"resource":[],"welcomeSeen":false,"corrections":[],"calendarTimeZone":null,"lastClosedDate":null,"nextDayAvailableOn":null,"nextDayLocked":false}'::jsonb)
  ON CONFLICT (entitlement_id) DO NOTHING;
  SELECT * INTO r FROM spm_vitality.training_progress WHERE entitlement_id = eid;
  RETURN jsonb_build_object('productKey', 'vitality', 'scheduleVersion', 'spm-20261203-v4',
    'userId', p_user, 'planId', eid, 'revision', r.revision, 'state', r.state);
END;
$$;

CREATE OR REPLACE FUNCTION public.spm_vitality_training_write(p_user uuid, p_plan uuid, p_revision bigint, p_state jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE eid uuid; r spm_vitality.training_progress%ROWTYPE;
BEGIN
  SELECT e.id INTO eid FROM spm_vitality.entitlements e
  WHERE e.user_id = p_user AND e.id = p_plan AND e.product_key = 'vitality' AND e.state = 'active'
    AND (e.expires_at IS NULL OR e.expires_at > now())
  FOR SHARE;
  IF eid IS NULL THEN RETURN NULL; END IF;
  IF p_revision IS NULL OR p_revision < 0 OR p_state IS NULL OR jsonb_typeof(p_state) <> 'object'
    OR octet_length(p_state::text) > 2097152
    OR jsonb_typeof(p_state->'cycleStatus') IS DISTINCT FROM 'string'
    OR p_state->>'cycleStatus' NOT IN ('active', 'completed')
    OR jsonb_typeof(p_state->'day') IS DISTINCT FROM 'number'
    OR (p_state->>'day')::numeric NOT BETWEEN 1 AND 28
    OR (p_state->>'day')::numeric <> trunc((p_state->>'day')::numeric)
    OR jsonb_typeof(p_state->'answers') IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_state->'daily') IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_state->'modules') IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_state->'completed') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_state->'safety') IS DISTINCT FROM 'string'
    OR p_state->>'safety' NOT IN ('none', 'review', 'urgent')
    OR jsonb_typeof(p_state->'flags') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_state->'resource') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_state->'checkins') IS DISTINCT FROM 'array'
  THEN RAISE EXCEPTION 'Invalid Vitality state'; END IF;
  UPDATE spm_vitality.training_progress
  SET state = p_state, revision = revision + 1, updated_at = now()
  WHERE entitlement_id = eid AND revision = p_revision RETURNING * INTO r;
  IF NOT FOUND THEN RETURN jsonb_build_object('conflict', true); END IF;
  RETURN jsonb_build_object('productKey', 'vitality', 'scheduleVersion', 'spm-20261203-v4',
    'userId', p_user, 'planId', eid, 'revision', r.revision, 'state', r.state);
END;
$$;
REVOKE ALL ON FUNCTION public.spm_vitality_training_read(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.spm_vitality_training_write(uuid, uuid, bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spm_vitality_training_read(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.spm_vitality_training_write(uuid, uuid, bigint, jsonb) TO service_role;

COMMIT;
