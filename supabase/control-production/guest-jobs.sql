CREATE TABLE spm_control_live.guest_tickets(digest bytea PRIMARY KEY,expires_at timestamptz NOT NULL);
ALTER TABLE spm_control_live.guest_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_control_live.guest_tickets FROM PUBLIC,anon,authenticated;
CREATE TABLE spm_control_live.guest_settings(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),portal_hash text CHECK(portal_hash ~ '^[a-f0-9]{64}$'),mail_verified boolean NOT NULL DEFAULT false);
ALTER TABLE spm_control_live.guest_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_control_live.guest_settings FROM PUBLIC,anon,authenticated;
INSERT INTO spm_control_live.guest_settings DEFAULT VALUES;
CREATE FUNCTION public.spm_guest_gateway(p_token text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('portal',coalesce(s.portal_hash=encode(extensions.digest(p_token,'sha256'),'hex'),false),'mailer',s.mail_verified) FROM spm_control_live.guest_settings s WHERE s.singleton;
$$;
CREATE FUNCTION public.spm_guest_consume_ticket(p_token text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN DELETE FROM spm_control_live.guest_tickets WHERE digest=extensions.digest(p_token,'sha256') AND expires_at>now(); RETURN FOUND; END $$;
CREATE FUNCTION public.spm_guest_dispatch() RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE token text; rid bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM spm_control_live.guest_orders WHERE next_check<=now() AND (transaction_id IS NULL OR (account_id IS NOT NULL AND NOT admin_finished))) THEN RETURN NULL; END IF;
 DELETE FROM spm_control_live.guest_tickets WHERE expires_at<=now();
 token:=encode(extensions.gen_random_bytes(32),'hex');
 INSERT INTO spm_control_live.guest_tickets VALUES(extensions.digest(token,'sha256'),now()+interval '90 seconds');
 SELECT net.http_post(url:='https://jogirmziqjlsttbbarcx.supabase.co/functions/v1/spm-control-pospago',headers:=jsonb_build_object('Content-Type','application/json','x-spm-dispatch',token),body:='{"op":"sync"}'::jsonb,timeout_milliseconds:=40000) INTO rid;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.spm_guest_gateway(text),public.spm_guest_consume_ticket(text),public.spm_guest_dispatch() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_guest_gateway(text),public.spm_guest_consume_ticket(text) TO service_role;
SELECT cron.schedule('spm-control-pospago','* * * * *','SELECT public.spm_guest_dispatch()');
CREATE TABLE spm_control_live.guest_limits(bucket text PRIMARY KEY,starts timestamptz NOT NULL,hits int NOT NULL);
ALTER TABLE spm_control_live.guest_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_control_live.guest_limits FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.spm_guest_rate(p_bucket text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE used int;
BEGIN
 IF p_bucket IS NULL OR p_bucket !~ '^[0-9a-f]{64}$' THEN RETURN false; END IF;
 DELETE FROM spm_control_live.guest_limits WHERE starts<now()-interval '2 hours';
 INSERT INTO spm_control_live.guest_limits AS g VALUES(p_bucket,now(),1) ON CONFLICT(bucket) DO UPDATE SET starts=CASE WHEN g.starts<now()-interval '10 minutes' THEN now() ELSE g.starts END,hits=CASE WHEN g.starts<now()-interval '10 minutes' THEN 1 ELSE g.hits+1 END RETURNING hits INTO used;
 RETURN used<=35;
END $$;
REVOKE ALL ON FUNCTION public.spm_guest_rate(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_guest_rate(text) TO service_role;