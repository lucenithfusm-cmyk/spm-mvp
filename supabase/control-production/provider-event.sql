-- A Wompi notification can schedule an independently confirmed transaction without a browser return.
ALTER TABLE spm_control_live.orders ADD COLUMN provider_approved_id text UNIQUE
  CHECK (provider_approved_id ~ '^[A-Za-z0-9-]{5,100}$');
CREATE FUNCTION public.spm_control_live_note_approval(p_reference text,p_transaction text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  UPDATE spm_control_live.orders SET provider_approved_id=p_transaction,next_check_at=now()
   WHERE reference=p_reference AND admin_reserved AND admin_delivered_at IS NULL
     AND (provider_approved_id IS NULL OR provider_approved_id=p_transaction)
     AND (transaction_id IS NULL OR transaction_id=p_transaction);
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.spm_control_live_note_approval(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_live_note_approval(text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.spm_control_live_claim_reconciliation()
RETURNS TABLE(reference text,user_id uuid,transaction_id text) LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH due AS (
   SELECT o.reference FROM spm_control_live.orders o WHERE o.admin_reserved AND o.admin_delivered_at IS NULL AND o.next_check_at<=now()
   ORDER BY o.next_check_at LIMIT 8 FOR UPDATE SKIP LOCKED
 ) UPDATE spm_control_live.orders o SET next_check_at=now()+CASE
   WHEN o.created_at<now()-interval '2 days' AND o.provider_approved_id IS NULL AND o.transaction_id IS NULL THEN interval '1 day'
   WHEN o.created_at<now()-interval '2 hours' AND o.provider_approved_id IS NULL AND o.transaction_id IS NULL THEN interval '30 minutes'
   ELSE interval '2 minutes' END FROM due WHERE o.reference=due.reference
   RETURNING o.reference,o.user_id,coalesce(o.transaction_id,o.provider_approved_id);
$$;
