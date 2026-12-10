-- Control accounts belong to this project's Auth. The clinical state is private to Control.
CREATE SCHEMA spm_control_live;
REVOKE ALL ON SCHEMA spm_control_live FROM PUBLIC,anon,authenticated;

CREATE TABLE spm_control_live.orders (
  reference text PRIMARY KEY CHECK (reference ~ '^SPM-CONTROL-[0-9]{8}-[A-F0-9]{12}$'),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  amount_minor bigint NOT NULL CHECK (amount_minor = 12900000),
  currency text NOT NULL CHECK (currency = 'COP'),
  transaction_id text UNIQUE CHECK (transaction_id ~ '^[A-Za-z0-9-]{5,100}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE spm_control_live.entitlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id),
  reference text NOT NULL UNIQUE REFERENCES spm_control_live.orders(reference),
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','revoked'))
);
ALTER TABLE spm_control_live.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE spm_control_live.entitlements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_control_live.orders, spm_control_live.entitlements FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.spm_control_live_bind_order(p_user uuid,p_reference text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=p_user AND NOT u.is_anonymous AND u.email_confirmed_at IS NOT NULL) THEN RETURN false; END IF;
  INSERT INTO spm_control_live.orders(reference,user_id,amount_minor,currency)
    VALUES (p_reference,p_user,12900000,'COP') ON CONFLICT (reference) DO NOTHING;
  RETURN EXISTS (SELECT 1 FROM spm_control_live.orders WHERE reference=p_reference AND user_id=p_user);
END $$;

-- Server calls this only after the merchant API and the Admin ledger confirm approval.
-- Derive the recipient from the reservation. Repeated confirmations never touch progress.
CREATE FUNCTION public.spm_control_live_grant(p_reference text,p_transaction text,p_amount bigint,p_currency text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  ord spm_control_live.orders;
  entitlement uuid;
BEGIN
  IF p_amount IS DISTINCT FROM 12900000 OR p_currency IS DISTINCT FROM 'COP' OR p_transaction IS NULL
     OR p_transaction !~ '^[A-Za-z0-9-]{5,100}$' THEN RETURN NULL; END IF;
  SELECT * INTO ord FROM spm_control_live.orders WHERE reference=p_reference FOR UPDATE;
  IF NOT FOUND OR (ord.transaction_id IS NOT NULL AND ord.transaction_id <> p_transaction) THEN RETURN NULL; END IF;
  UPDATE spm_control_live.orders SET transaction_id=p_transaction WHERE reference=p_reference;
  INSERT INTO spm_control_live.entitlements(user_id,reference) VALUES (ord.user_id,p_reference)
    ON CONFLICT (user_id) DO NOTHING;
  SELECT id INTO entitlement FROM spm_control_live.entitlements WHERE user_id=ord.user_id AND state='active' AND reference=p_reference;
  IF entitlement IS NULL THEN RAISE EXCEPTION 'Conflicting Control entitlement'; END IF;
  RETURN entitlement;
END $$;
REVOKE ALL ON FUNCTION public.spm_control_live_bind_order(uuid,text),public.spm_control_live_grant(text,text,bigint,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_live_bind_order(uuid,text),public.spm_control_live_grant(text,text,bigint,text) TO service_role;

CREATE TABLE IF NOT EXISTS spm_control_live.training_progress (
 entitlement_id uuid PRIMARY KEY REFERENCES spm_control_live.entitlements(id) ON DELETE CASCADE,
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 state jsonb NOT NULL CHECK(jsonb_typeof(state)='object'),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE spm_control_live.training_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_control_live.training_progress FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.spm_control_live_training_read(p_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE eid uuid; r spm_control_live.training_progress%ROWTYPE;
BEGIN
 SELECT id INTO eid FROM spm_control_live.entitlements WHERE user_id=p_user AND state='active' FOR SHARE;
 IF eid IS NULL THEN RETURN NULL; END IF;
 INSERT INTO spm_control_live.training_progress(entitlement_id,state)
 VALUES(eid,'{"day":1,"completed":[],"cycleStatus":"active","answers":{},"safety":"none","safetyScreen":"pending","flags":[],"checkins":[],"daily":{},"modules":{},"resource":[],"ep":[],"welcomeSeen":false,"corrections":[]}'::jsonb)
 ON CONFLICT DO NOTHING;
 SELECT * INTO r FROM spm_control_live.training_progress WHERE entitlement_id=eid;
 RETURN jsonb_build_object('userId',p_user,'planId',eid,'revision',r.revision,'state',r.state);
END;$$;
CREATE OR REPLACE FUNCTION public.spm_control_live_training_write(p_user uuid,p_revision bigint,p_state jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE eid uuid; r spm_control_live.training_progress%ROWTYPE;
BEGIN
 SELECT id INTO eid FROM spm_control_live.entitlements WHERE user_id=p_user AND state='active' FOR SHARE;
 IF eid IS NULL THEN RETURN NULL; END IF;
 IF p_revision IS NULL OR p_revision<0 OR jsonb_typeof(p_state)<>'object' OR octet_length(p_state::text)>2097152 THEN RAISE EXCEPTION 'Invalid training state'; END IF;
 UPDATE spm_control_live.training_progress SET state=p_state,revision=revision+1,updated_at=now()
 WHERE entitlement_id=eid AND revision=p_revision RETURNING * INTO r;
 IF NOT FOUND THEN RETURN jsonb_build_object('conflict',true); END IF;
 RETURN jsonb_build_object('userId',p_user,'planId',eid,'revision',r.revision,'state',r.state);
END;$$;
REVOKE ALL ON FUNCTION public.spm_control_live_training_read(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.spm_control_live_training_write(uuid,bigint,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_live_training_read(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.spm_control_live_training_write(uuid,bigint,jsonb) TO service_role;
