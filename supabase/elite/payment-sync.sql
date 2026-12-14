-- Prepared for SPM Premium after elite/commerce.sql and the Elite Edge functions.
-- Installing this file creates an INACTIVE Elite-only cron job. It never calls
-- the dispatcher or enables sales. No Control/Vitality job or function changes.
BEGIN;

DO $prerequisites$
BEGIN
 IF current_user <> 'postgres' THEN
  RAISE EXCEPTION 'Install the Elite cron helper as the existing postgres job owner';
 END IF;
 IF to_regclass('spm_elite.orders') IS NULL OR to_regclass('spm_elite.tickets') IS NULL
  OR to_regclass('cron.job') IS NULL
  OR to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') IS NULL THEN
  RAISE EXCEPTION 'Elite commerce, pg_cron and pg_net must already be installed';
 END IF;
END
$prerequisites$;

CREATE OR REPLACE FUNCTION spm_elite.dispatch()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
DECLARE token text;
BEGIN
 DELETE FROM spm_elite.tickets WHERE expires<now();
 IF NOT EXISTS (
  SELECT 1 FROM spm_elite.orders
   WHERE NOT finished AND next_check<=now()
    AND ((tx IS NULL AND checkout_until>now()-interval '7 days') OR account_id IS NOT NULL)
 ) THEN
  RETURN NULL;
 END IF;
 token:=encode(extensions.gen_random_bytes(32),'hex');
 INSERT INTO spm_elite.tickets(digest,expires)
  VALUES(extensions.digest(token,'sha256'),now()+interval '90 seconds');
 -- The receiving RPC atomically consumes this ticket. No static credential is
 -- stored in the cron command, function body or request headers.
 RETURN net.http_post(
  url:='https://jogirmziqjlsttbbarcx.supabase.co/functions/v1/spm-elite-checkout',
  body:='{"op":"sync"}'::jsonb,
  headers:=jsonb_build_object('Content-Type','application/json','x-spm-dispatch',token),
  timeout_milliseconds:=45000
 );
END
$function$;
REVOKE ALL ON FUNCTION spm_elite.dispatch() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION spm_elite.dispatch() TO postgres;

DO $job$
DECLARE existing_job cron.job; created_job bigint;
BEGIN
 IF (SELECT count(*) FROM cron.job WHERE jobname='spm-elite-pospago')>1 THEN
  RAISE EXCEPTION 'More than one spm-elite-pospago job exists; review before replacing';
 END IF;
 SELECT * INTO existing_job FROM cron.job WHERE jobname='spm-elite-pospago';
 IF FOUND THEN
  -- Reapplying this installer preserves an already reviewed Elite schedule.
  -- A different definition is an explicit conflict, never silently replaced.
  IF existing_job.command IS DISTINCT FROM 'select spm_elite.dispatch();'
   OR existing_job.schedule IS DISTINCT FROM '* * * * *'
   OR existing_job.username IS DISTINCT FROM 'postgres'
   OR existing_job.database IS DISTINCT FROM current_database() THEN
   RAISE EXCEPTION 'Existing spm-elite-pospago job differs; review before replacing';
  END IF;
 ELSE
  created_job:=cron.schedule('spm-elite-pospago','* * * * *','select spm_elite.dispatch();');
  PERFORM cron.alter_job(created_job,active:=false);
 END IF;
END
$job$;

COMMIT;
