-- A verified account reserves its own reference before Checkout can sign a charge.
-- Provider confirmations can only consume that pre-existing reservation.
DROP FUNCTION public.spm_control_live_bind_order(uuid,text);
ALTER TABLE spm_control_live.orders ADD UNIQUE (user_id);
CREATE FUNCTION public.spm_control_live_reserve()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid := auth.uid();
  reservation spm_control_live.orders;
BEGIN
  IF uid IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id=uid AND NOT is_anonymous AND email_confirmed_at IS NOT NULL)
    THEN RAISE EXCEPTION 'Verified buyer required'; END IF;
  INSERT INTO spm_control_live.orders(reference,user_id,amount_minor,currency)
    VALUES ('SPM-CONTROL-' || to_char(now() AT TIME ZONE 'UTC','YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)), uid,12900000,'COP')
    ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO STRICT reservation FROM spm_control_live.orders WHERE user_id=uid;
  IF reservation.transaction_id IS NOT NULL THEN RAISE EXCEPTION 'Already purchased'; END IF;
  RETURN reservation.reference;
END $$;
REVOKE ALL ON FUNCTION public.spm_control_live_reserve() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_live_reserve() TO authenticated;

-- Keep the inner grant private to its owner. The service can call only the checked wrapper.
REVOKE EXECUTE ON FUNCTION public.spm_control_live_grant(text,text,bigint,text) FROM service_role;
CREATE FUNCTION public.spm_control_live_deliver(p_user uuid,p_reference text,p_transaction text,p_amount bigint,p_currency text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM spm_control_live.orders WHERE reference=p_reference AND user_id=p_user FOR UPDATE)
    THEN RETURN NULL; END IF;
  RETURN public.spm_control_live_grant(p_reference,p_transaction,p_amount,p_currency);
END $$;
REVOKE ALL ON FUNCTION public.spm_control_live_deliver(uuid,text,text,bigint,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_control_live_deliver(uuid,text,text,bigint,text) TO service_role;
