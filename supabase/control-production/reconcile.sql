ALTER TABLE spm_control_live.orders ADD COLUMN next_check_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX spm_control_live_next_check ON spm_control_live.orders(next_check_at) WHERE transaction_id IS NULL;
CREATE FUNCTION public.spm_control_live_claim_reconciliation()
RETURNS TABLE(reference text) LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
  WITH due AS (
    SELECT o.reference FROM spm_control_live.orders o
    WHERE o.transaction_id IS NULL AND o.next_check_at <= now()
    ORDER BY o.next_check_at LIMIT 8 FOR UPDATE SKIP LOCKED
  )
  UPDATE spm_control_live.orders o
  SET next_check_at = now() + CASE WHEN o.created_at < now() - interval '2 days' THEN interval '1 day'
                                  WHEN o.created_at < now() - interval '2 hours' THEN interval '30 minutes'
                                  ELSE interval '2 minutes' END
  FROM due WHERE due.reference=o.reference RETURNING o.reference;
$$;
REVOKE ALL ON FUNCTION public.spm_control_live_claim_reconciliation() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_live_claim_reconciliation() TO service_role;

CREATE TABLE spm_control_live.dispatch_tickets(
  digest bytea PRIMARY KEY,
  scope text NOT NULL CHECK(scope IN ('merchant','orders')),
  expires_at timestamptz NOT NULL
);
ALTER TABLE spm_control_live.dispatch_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_control_live.dispatch_tickets FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.spm_control_live_authorize_dispatch(p_token text,p_scope text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF p_token !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
  DELETE FROM spm_control_live.dispatch_tickets
   WHERE digest=extensions.digest(p_token,'sha256') AND scope=p_scope AND expires_at>now();
  RETURN FOUND;
END $$;

CREATE FUNCTION public.spm_control_live_dispatch(p_check boolean DEFAULT false)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ticket text; task text; request_id bigint;
BEGIN
  IF NOT p_check AND NOT EXISTS(SELECT 1 FROM spm_control_live.orders o WHERE o.transaction_id IS NULL AND o.next_check_at<=now()) THEN RETURN NULL; END IF;
  task:=CASE WHEN p_check THEN 'merchant' ELSE 'orders' END;
  DELETE FROM spm_control_live.dispatch_tickets WHERE expires_at<=now();
  ticket:=encode(extensions.gen_random_bytes(32),'hex');
  INSERT INTO spm_control_live.dispatch_tickets VALUES(extensions.digest(ticket,'sha256'),task,now()+interval '90 seconds');
  SELECT net.http_post(
    url:='https://jogirmziqjlsttbbarcx.supabase.co/functions/v1/spm-control-reconcile',
    params:=jsonb_build_object('check',task),
    headers:=jsonb_build_object('Content-Type','application/json','x-spm-dispatch',ticket),
    body:='{}'::jsonb,timeout_milliseconds:=35000
  ) INTO request_id;
  RETURN request_id;
END $$;
REVOKE ALL ON FUNCTION public.spm_control_live_authorize_dispatch(text,text),public.spm_control_live_dispatch(boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_live_authorize_dispatch(text,text),public.spm_control_live_dispatch(boolean) TO service_role;
