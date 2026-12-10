CREATE TABLE spm_control_live.release (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  sales_enabled boolean NOT NULL DEFAULT false
);
ALTER TABLE spm_control_live.release ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_control_live.release FROM PUBLIC,anon,authenticated;
INSERT INTO spm_control_live.release DEFAULT VALUES;
CREATE FUNCTION public.spm_control_live_sales_ready()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT sales_enabled FROM spm_control_live.release WHERE singleton;
$$;
REVOKE ALL ON FUNCTION public.spm_control_live_sales_ready() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_live_sales_ready() TO service_role;

CREATE OR REPLACE FUNCTION public.spm_control_live_dispatch(p_check boolean DEFAULT false)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ticket text; task text; request_id bigint;
BEGIN
  IF NOT p_check AND NOT EXISTS(SELECT 1 FROM spm_control_live.orders o WHERE o.admin_reserved AND o.admin_delivered_at IS NULL AND o.next_check_at<=now()) THEN RETURN NULL; END IF;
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
