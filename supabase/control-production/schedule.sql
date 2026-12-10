CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('spm-control-confirmar-pagos','* * * * *','SELECT public.spm_control_live_dispatch(false)');
