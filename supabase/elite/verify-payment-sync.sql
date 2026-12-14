-- Read-only checks after payment-sync.sql, before activating the new cron job.
-- Does not call a dispatcher, claim/ack a message, mint a ticket or queue HTTP.
DO $verify$
DECLARE dispatcher oid:=to_regprocedure('spm_elite.dispatch()'); configured_job cron.job;
BEGIN
 IF dispatcher IS NULL THEN RAISE EXCEPTION 'Elite dispatch helper is missing'; END IF;
 IF (SELECT prosecdef OR pg_get_userbyid(proowner)<>'postgres'
      OR NOT coalesce(proconfig @> ARRAY['search_path=""'],false)
     FROM pg_proc WHERE oid=dispatcher) THEN
  RAISE EXCEPTION 'Elite dispatch must be postgres-owned, invoker security with an empty search path';
 END IF;
 IF has_function_privilege('anon',dispatcher,'EXECUTE')
  OR has_function_privilege('authenticated',dispatcher,'EXECUTE')
  OR has_function_privilege('service_role',dispatcher,'EXECUTE') THEN
  RAISE EXCEPTION 'Elite dispatch is executable by a non-scheduler role';
 END IF;
 SELECT * INTO configured_job FROM cron.job WHERE jobname='spm-elite-pospago';
 IF NOT FOUND OR configured_job.command IS DISTINCT FROM 'select spm_elite.dispatch();'
  OR configured_job.schedule IS DISTINCT FROM '* * * * *'
  OR configured_job.username IS DISTINCT FROM 'postgres'
  OR configured_job.database IS DISTINCT FROM current_database()
  OR configured_job.active IS DISTINCT FROM false THEN
  RAISE EXCEPTION 'The new Elite cron job must be configured and inactive before review';
 END IF;
END
$verify$;
SELECT 'Elite sync installer verified; job remains inactive and no HTTP or mail operation ran' AS result;
