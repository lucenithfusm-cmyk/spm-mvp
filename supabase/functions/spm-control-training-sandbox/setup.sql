-- Apply exclusively to SPM Central Sandbox. No existing entitlement or commerce record is changed.
BEGIN;
CREATE TABLE IF NOT EXISTS spm_control_test.training_progress (
 entitlement_id uuid PRIMARY KEY REFERENCES spm_control_test.entitlements(id) ON DELETE CASCADE,
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 state jsonb NOT NULL CHECK(jsonb_typeof(state)='object'),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE spm_control_test.training_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_control_test.training_progress FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.spm_control_training_read(p_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE eid uuid; r spm_control_test.training_progress%ROWTYPE;
BEGIN
 SELECT id INTO eid FROM spm_control_test.entitlements WHERE user_id=p_user AND state='active' FOR SHARE;
 IF eid IS NULL THEN RETURN NULL; END IF;
 INSERT INTO spm_control_test.training_progress(entitlement_id,state)
 VALUES(eid,'{"day":1,"completed":[],"cycleStatus":"active","answers":{},"safety":"none","safetyScreen":"pending","flags":[],"checkins":[],"daily":{},"modules":{},"resource":[],"ep":[],"welcomeSeen":false,"corrections":[]}'::jsonb)
 ON CONFLICT DO NOTHING;
 SELECT * INTO r FROM spm_control_test.training_progress WHERE entitlement_id=eid;
 RETURN jsonb_build_object('userId',p_user,'planId',eid,'revision',r.revision,'state',r.state);
END;$$;
CREATE OR REPLACE FUNCTION public.spm_control_training_write(p_user uuid,p_revision bigint,p_state jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE eid uuid; r spm_control_test.training_progress%ROWTYPE;
BEGIN
 SELECT id INTO eid FROM spm_control_test.entitlements WHERE user_id=p_user AND state='active' FOR SHARE;
 IF eid IS NULL THEN RETURN NULL; END IF;
 IF p_revision IS NULL OR p_revision<0 OR jsonb_typeof(p_state)<>'object' OR octet_length(p_state::text)>2097152 THEN RAISE EXCEPTION 'Invalid training state'; END IF;
 UPDATE spm_control_test.training_progress SET state=p_state,revision=revision+1,updated_at=now()
 WHERE entitlement_id=eid AND revision=p_revision RETURNING * INTO r;
 IF NOT FOUND THEN RETURN jsonb_build_object('conflict',true); END IF;
 RETURN jsonb_build_object('userId',p_user,'planId',eid,'revision',r.revision,'state',r.state);
END;$$;
REVOKE ALL ON FUNCTION public.spm_control_training_read(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.spm_control_training_write(uuid,bigint,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_training_read(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.spm_control_training_write(uuid,bigint,jsonb) TO service_role;
COMMIT;
