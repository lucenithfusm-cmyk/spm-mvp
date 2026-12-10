DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name='spm_control_admin_ledger_v1') THEN
    PERFORM vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'spm_control_admin_ledger_v1','Control-only ledger service');
  END IF;
END $$;
CREATE FUNCTION public.spm_control_live_service_credential()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='spm_control_admin_ledger_v1';
$$;
REVOKE ALL ON FUNCTION public.spm_control_live_service_credential() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_live_service_credential() TO service_role;

ALTER TABLE spm_control_live.orders ADD COLUMN admin_reserved boolean NOT NULL DEFAULT false,
 ADD COLUMN admin_delivered_at timestamptz;
CREATE FUNCTION public.spm_control_live_confirm_reservation(p_reference text,p_user uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE spm_control_live.orders SET admin_reserved=true WHERE reference=p_reference AND user_id=p_user;
 RETURN FOUND;
END $$;
CREATE FUNCTION public.spm_control_live_confirm_delivery(p_reference text,p_transaction text,p_user uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE spm_control_live.orders SET admin_delivered_at=coalesce(admin_delivered_at,now())
 WHERE reference=p_reference AND transaction_id=p_transaction AND user_id=p_user;
 RETURN FOUND;
END $$;
DROP FUNCTION public.spm_control_live_claim_reconciliation();
CREATE FUNCTION public.spm_control_live_claim_reconciliation()
RETURNS TABLE(reference text,user_id uuid,transaction_id text) LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH due AS (
   SELECT o.reference FROM spm_control_live.orders o WHERE o.admin_reserved AND o.admin_delivered_at IS NULL AND o.next_check_at<=now()
   ORDER BY o.next_check_at LIMIT 8 FOR UPDATE SKIP LOCKED
 ) UPDATE spm_control_live.orders o SET next_check_at=now()+CASE
   WHEN o.created_at<now()-interval '2 days' AND o.transaction_id IS NULL THEN interval '1 day'
   WHEN o.created_at<now()-interval '2 hours' AND o.transaction_id IS NULL THEN interval '30 minutes'
   ELSE interval '2 minutes' END FROM due WHERE o.reference=due.reference RETURNING o.reference,o.user_id,o.transaction_id;
$$;
REVOKE ALL ON FUNCTION public.spm_control_live_confirm_reservation(text,uuid), public.spm_control_live_confirm_delivery(text,text,uuid),
 public.spm_control_live_claim_reconciliation() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_live_confirm_reservation(text,uuid), public.spm_control_live_confirm_delivery(text,text,uuid),
 public.spm_control_live_claim_reconciliation() TO service_role;
