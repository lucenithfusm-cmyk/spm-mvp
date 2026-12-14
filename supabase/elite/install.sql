-- Elite keeps its assessment, entitlement and progress separate from other products.
-- This file does not enable sales or grant a customer access.
BEGIN;
CREATE SCHEMA IF NOT EXISTS spm_elite;
REVOKE ALL ON SCHEMA spm_elite FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA spm_elite TO service_role;

CREATE TABLE IF NOT EXISTS spm_elite.settings (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 portal_hash text CHECK(portal_hash ~ '^[a-f0-9]{64}$'),
 sales_enabled boolean NOT NULL DEFAULT false,
 amount_minor bigint CHECK(amount_minor>0),
 currency text NOT NULL DEFAULT 'COP' CHECK(currency='COP')
);
INSERT INTO spm_elite.settings(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS spm_elite.assessments (
 id uuid PRIMARY KEY,
 browser_hash text NOT NULL UNIQUE CHECK(browser_hash ~ '^[a-f0-9]{64}$'),
 record jsonb NOT NULL CHECK(jsonb_typeof(record)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT (now()+interval '7 days'),
 CHECK(expires_at>created_at)
);
CREATE TABLE IF NOT EXISTS spm_elite.entitlements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id),
 assessment_id uuid NOT NULL REFERENCES spm_elite.assessments(id),
 product_key text NOT NULL DEFAULT 'elite' CHECK(product_key='elite'),
 state text NOT NULL DEFAULT 'active' CHECK(state IN ('active','revoked')),
 source_reference text NOT NULL UNIQUE CHECK(length(source_reference) BETWEEN 1 AND 180),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz,
 CHECK(expires_at IS NULL OR expires_at>created_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS elite_one_active_plan_per_user ON spm_elite.entitlements(user_id) WHERE state='active';
CREATE INDEX IF NOT EXISTS elite_entitlement_assessment ON spm_elite.entitlements(assessment_id);
CREATE TABLE IF NOT EXISTS spm_elite.training_progress (
 entitlement_id uuid PRIMARY KEY REFERENCES spm_elite.entitlements(id),
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 state jsonb NOT NULL CHECK(jsonb_typeof(state)='object'),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS spm_elite.handoffs (
 digest bytea PRIMARY KEY,
 assessment_id uuid NOT NULL REFERENCES spm_elite.assessments(id),
 purpose text NOT NULL CHECK(purpose IN ('preview','checkout')),
 expires_at timestamptz NOT NULL DEFAULT (now()+interval '10 minutes')
);
ALTER TABLE spm_elite.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE spm_elite.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE spm_elite.entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE spm_elite.training_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE spm_elite.handoffs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA spm_elite FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON ALL TABLES IN SCHEMA spm_elite TO service_role;
GRANT DELETE ON spm_elite.handoffs TO service_role;

CREATE OR REPLACE FUNCTION public.spm_elite_assessment(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE r spm_elite.assessments%ROWTYPE; v jsonb:=p->'record'; op text:=p->>'op'; aid uuid; token text;
BEGIN
 IF op='portal' THEN
  RETURN to_jsonb(exists(select 1 from spm_elite.settings where portal_hash=p->>'hash'));
 END IF;
 IF p->>'browserHash' IS NULL OR p->>'browserHash' !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid assessment session'; END IF;
 IF op IN ('exchange','claim') THEN
  IF p->>'ticket' IS NULL OR p->>'ticket' !~ '^[a-f0-9]{64}$' THEN RETURN NULL; END IF;
  DELETE FROM spm_elite.handoffs WHERE digest=extensions.digest(p->>'ticket','sha256')
    AND purpose=case when op='exchange' then 'preview' else 'checkout' end AND expires_at>now()
    RETURNING assessment_id INTO aid;
  IF aid IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO r FROM spm_elite.assessments WHERE id=aid AND expires_at>now();
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF op='claim' THEN
   UPDATE spm_elite.assessments SET browser_hash=p->>'browserHash' WHERE id=aid;
   RETURN jsonb_build_object('assessmentId',aid,'claimed',true);
  END IF;
  token:=encode(extensions.gen_random_bytes(32),'hex');
  INSERT INTO spm_elite.handoffs(digest,assessment_id,purpose) VALUES(extensions.digest(token,'sha256'),aid,'checkout');
  RETURN jsonb_build_object('record',r.record,'checkoutTicket',token);
 ELSIF op='handoff' THEN
  SELECT * INTO r FROM spm_elite.assessments WHERE browser_hash=p->>'browserHash' AND expires_at>now();
  IF NOT FOUND THEN RETURN NULL; END IF;
  token:=encode(extensions.gen_random_bytes(32),'hex');
  INSERT INTO spm_elite.handoffs(digest,assessment_id,purpose) VALUES(extensions.digest(token,'sha256'),r.id,'preview');
  RETURN jsonb_build_object('ticket',token);
 END IF;
 IF op='store' THEN
  IF jsonb_typeof(v) IS DISTINCT FROM 'object' OR octet_length(v::text)>1048576
   OR v->>'version' IS DISTINCT FROM 'spm-elite-assessment-v1'
   OR jsonb_typeof(v->'motives') IS DISTINCT FROM 'array'
   OR jsonb_array_length(v->'motives') NOT BETWEEN 1 AND 6
   OR jsonb_typeof(v->'answers') IS DISTINCT FROM 'object'
   OR jsonb_typeof(v->'profile') IS DISTINCT FROM 'object'
   OR jsonb_typeof(v->'route'->'days') IS DISTINCT FROM 'object'
   OR jsonb_typeof(v->'trainingSeed'->'assessmentData') IS DISTINCT FROM 'object'
   OR v->'trainingSeed'->'assessmentData'->>'id' IS DISTINCT FROM v->>'id'
   OR v->'trainingSeed'->'assessmentData'->'answers' IS DISTINCT FROM v->'answers'
   OR v->'trainingSeed'->'assessmentData'->'route' IS DISTINCT FROM v->'route'
  THEN RAISE EXCEPTION 'Invalid assessment record'; END IF;
  INSERT INTO spm_elite.assessments(id,browser_hash,record,expires_at)
   VALUES((v->>'id')::uuid,p->>'browserHash',v,(v->>'expiresAt')::timestamptz) RETURNING * INTO r;
  RETURN r.record;
 ELSIF op='read' THEN
  SELECT * INTO r FROM spm_elite.assessments WHERE browser_hash=p->>'browserHash' AND expires_at>now();
  RETURN r.record;
 ELSIF op='checkout' THEN
  RETURN to_jsonb(exists(select 1 from spm_elite.assessments a,spm_elite.settings s
   where a.id=(p->>'assessmentId')::uuid and a.browser_hash=p->>'browserHash' and a.expires_at>now()
    and coalesce(jsonb_array_length(a.record->'profile'->'urgent'),0)=0 and s.sales_enabled and s.amount_minor>0));
 END IF;
 RAISE EXCEPTION 'Invalid assessment operation';
END;
$$;

CREATE OR REPLACE FUNCTION public.spm_elite_training_read(p_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE eid uuid; aid uuid; r spm_elite.training_progress%ROWTYPE;
BEGIN
 SELECT e.id,e.assessment_id INTO eid,aid FROM spm_elite.entitlements e
 WHERE e.user_id=p_user AND e.product_key='elite' AND e.state='active'
 AND (e.expires_at IS NULL OR e.expires_at>now()) FOR SHARE;
 IF eid IS NULL THEN RETURN NULL; END IF;
 INSERT INTO spm_elite.training_progress(entitlement_id,state)
 SELECT eid,a.record->'trainingSeed' FROM spm_elite.assessments a WHERE a.id=aid
 ON CONFLICT(entitlement_id) DO NOTHING;
 SELECT * INTO r FROM spm_elite.training_progress WHERE entitlement_id=eid;
 IF NOT FOUND THEN RAISE EXCEPTION 'Missing Elite assessment'; END IF;
 RETURN jsonb_build_object('productKey','elite','scheduleVersion','spm-20261203-v4',
   'userId',p_user,'planId',eid,'revision',r.revision,'state',r.state);
END;
$$;

CREATE OR REPLACE FUNCTION public.spm_elite_training_write(p_user uuid,p_plan uuid,p_revision bigint,p_state jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE eid uuid; r spm_elite.training_progress%ROWTYPE;
BEGIN
 SELECT e.id INTO eid FROM spm_elite.entitlements e
 WHERE e.id=p_plan AND e.user_id=p_user AND e.product_key='elite' AND e.state='active'
 AND (e.expires_at IS NULL OR e.expires_at>now()) FOR SHARE;
 IF eid IS NULL THEN RETURN NULL; END IF;
 IF p_revision IS NULL OR p_revision<0 OR jsonb_typeof(p_state) IS DISTINCT FROM 'object'
 OR octet_length(p_state::text)>3145728
 OR jsonb_typeof(p_state->'cycleStatus') IS DISTINCT FROM 'string'
 OR p_state->>'cycleStatus' NOT IN ('active','completed')
 OR jsonb_typeof(p_state->'day') IS DISTINCT FROM 'number'
 OR (p_state->>'day')::numeric NOT BETWEEN 1 AND 28
 OR (p_state->>'day')::numeric<>trunc((p_state->>'day')::numeric)
 OR jsonb_typeof(p_state->'answers') IS DISTINCT FROM 'object'
 OR jsonb_typeof(p_state->'daily') IS DISTINCT FROM 'object'
 OR jsonb_typeof(p_state->'modules') IS DISTINCT FROM 'object'
 OR jsonb_typeof(p_state->'completed') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p_state->'safety') IS DISTINCT FROM 'string'
 OR p_state->>'safety' NOT IN ('none','review','urgent')
 OR jsonb_typeof(p_state->'flags') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p_state->'resource') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p_state->'checkins') IS DISTINCT FROM 'array'
 THEN RAISE EXCEPTION 'Invalid Elite state'; END IF;
 SELECT * INTO r FROM spm_elite.training_progress WHERE entitlement_id=eid FOR UPDATE;
 IF NOT FOUND OR r.revision<>p_revision THEN RETURN jsonb_build_object('conflict',true); END IF;
 IF p_state->'assessmentData' IS DISTINCT FROM r.state->'assessmentData' THEN RAISE EXCEPTION 'Immutable initial assessment'; END IF;
 UPDATE spm_elite.training_progress SET state=p_state,revision=revision+1,updated_at=now()
 WHERE entitlement_id=eid AND revision=p_revision RETURNING * INTO r;
 RETURN jsonb_build_object('productKey','elite','scheduleVersion','spm-20261203-v4',
  'userId',p_user,'planId',eid,'revision',r.revision,'state',r.state);
END;
$$;
REVOKE ALL ON FUNCTION public.spm_elite_assessment(jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.spm_elite_training_read(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.spm_elite_training_write(uuid,uuid,bigint,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_elite_assessment(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.spm_elite_training_read(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.spm_elite_training_write(uuid,uuid,bigint,jsonb) TO service_role;
COMMIT;
