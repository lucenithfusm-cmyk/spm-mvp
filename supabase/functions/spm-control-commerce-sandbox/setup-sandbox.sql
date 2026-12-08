-- Apply only to the isolated Central Sandbox project with synthetic users.
BEGIN;
CREATE SCHEMA IF NOT EXISTS spm_control_test;
REVOKE ALL ON SCHEMA spm_control_test FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS spm_control_test.nonces (
  id uuid PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS spm_control_test_nonces_expiry ON spm_control_test.nonces (expires_at);

CREATE TABLE IF NOT EXISTS spm_control_test.entitlements (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'revoked'))
);
CREATE TABLE IF NOT EXISTS spm_control_test.grants (
  transaction_id text PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES spm_control_test.entitlements(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS spm_control_test.handoffs (
  code_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  state text NOT NULL,
  audience text NOT NULL,
  session_exp bigint NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS spm_control_test_handoffs_expiry ON spm_control_test.handoffs (expires_at);
ALTER TABLE spm_control_test.handoffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE spm_control_test.nonces ENABLE ROW LEVEL SECURITY;
ALTER TABLE spm_control_test.entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE spm_control_test.grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA spm_control_test FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.spm_sandbox_control_claim_nonce(p_nonce uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  DELETE FROM spm_control_test.nonces WHERE expires_at < now();
  INSERT INTO spm_control_test.nonces VALUES (p_nonce, now() + interval '11 minutes')
    ON CONFLICT DO NOTHING;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.spm_sandbox_control_read(p_user uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT COALESCE((SELECT e.state FROM spm_control_test.entitlements e WHERE e.user_id = p_user), 'pending');
$$;

CREATE OR REPLACE FUNCTION public.spm_sandbox_control_grant(p_user uuid, p_reference text, p_transaction text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_id uuid;
  v_user uuid;
  v_ref text;
BEGIN
  IF p_user IS NULL OR p_reference IS NULL OR p_transaction IS NULL OR
     p_reference !~* '^SPM-CONTROL-[0-9]{8}-[A-F0-9]{12}$' OR
     p_transaction !~ '^[A-Za-z0-9_-]{1,128}$' THEN
    RETURN NULL;
  END IF;
  -- Serialize retries and conflicting claims on the payment before inserting an entitlement.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('spm-control-test:' || p_transaction, 0));
  SELECT user_id, reference INTO v_user, v_ref
    FROM spm_control_test.grants WHERE transaction_id = p_transaction;
  IF FOUND THEN
    IF v_user <> p_user OR v_ref <> p_reference THEN RETURN NULL; END IF;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user AND NOT is_anonymous) THEN
      RETURN NULL;
    END IF;
    -- A conflicting order reference rolls back the entitlement insert in this subtransaction.
    BEGIN
      INSERT INTO spm_control_test.entitlements(user_id) VALUES (p_user) ON CONFLICT DO NOTHING;
      IF NOT EXISTS (SELECT 1 FROM spm_control_test.entitlements WHERE user_id = p_user AND state = 'active') THEN
        RETURN NULL;
      END IF;
      INSERT INTO spm_control_test.grants VALUES (p_transaction, p_reference, p_user);
    EXCEPTION WHEN unique_violation THEN
      RETURN NULL;
    END;
  END IF;
  SELECT id INTO v_id FROM spm_control_test.entitlements
    WHERE user_id = p_user AND state = 'active';
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.spm_sandbox_control_claim_nonce(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.spm_sandbox_control_read(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.spm_sandbox_control_grant(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spm_sandbox_control_claim_nonce(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.spm_sandbox_control_read(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.spm_sandbox_control_grant(uuid, text, text) TO service_role;
CREATE OR REPLACE FUNCTION public.spm_sandbox_control_issue(
  p_hash text, p_user uuid, p_state text, p_audience text, p_session_exp bigint
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  DELETE FROM spm_control_test.handoffs WHERE expires_at < now();
  INSERT INTO spm_control_test.handoffs
    VALUES (p_hash, p_user, p_state, p_audience, p_session_exp, now() + interval '60 seconds');
END;
$$;

CREATE OR REPLACE FUNCTION public.spm_sandbox_control_consume(p_hash text, p_state text, p_audience text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$
  WITH consumed AS (
    DELETE FROM spm_control_test.handoffs
    WHERE code_hash = p_hash AND state = p_state AND audience = p_audience
      AND expires_at > now() AND session_exp > extract(epoch from now())
    RETURNING user_id, session_exp
  )
  SELECT jsonb_build_object('userId', user_id, 'expiresAt', session_exp) FROM consumed;
$$;

REVOKE ALL ON FUNCTION public.spm_sandbox_control_issue(text, uuid, text, text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.spm_sandbox_control_consume(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spm_sandbox_control_issue(text, uuid, text, text, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.spm_sandbox_control_consume(text, text, text) TO service_role;
COMMIT;
