CREATE TABLE spm_control_live.guest_orders (
 reference text PRIMARY KEY, purchase_id uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
 browser_hash text UNIQUE NOT NULL CHECK(browser_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(), next_check timestamptz NOT NULL DEFAULT now(),
 transaction_id text UNIQUE, payer_email text, account_id uuid REFERENCES auth.users(id), admin_finished boolean NOT NULL DEFAULT false,
 code_digest text, expires_at timestamptz, sent_at timestamptz, attempts integer NOT NULL DEFAULT 0,
 CHECK(transaction_id IS NOT NULL OR (payer_email IS NULL AND account_id IS NULL)),
 CHECK(reference ~ '^SPM-CONTROL-[0-9]{8}-[0-9A-F]{12}$')
);
ALTER TABLE spm_control_live.guest_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_control_live.guest_orders FROM PUBLIC,anon,authenticated;
CREATE INDEX spm_guest_due ON spm_control_live.guest_orders(next_check) WHERE transaction_id IS NULL OR (account_id IS NOT NULL AND NOT admin_finished);
ALTER TABLE spm_control_live.entitlements ALTER COLUMN reference DROP NOT NULL,
 ADD COLUMN guest_reference text UNIQUE REFERENCES spm_control_live.guest_orders(reference),
 ADD CONSTRAINT control_source_required CHECK(num_nonnulls(reference,guest_reference)=1);
CREATE FUNCTION public.spm_guest_purchase(p_browser text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o spm_control_live.guest_orders;
BEGIN
 IF p_browser IS NULL OR p_browser !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'bad proof'; END IF;
 INSERT INTO spm_control_live.guest_orders(reference,browser_hash) VALUES('SPM-CONTROL-'||to_char(now() AT TIME ZONE 'UTC','YYYYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),p_browser)
 ON CONFLICT(browser_hash) DO NOTHING;
 SELECT * INTO STRICT o FROM spm_control_live.guest_orders WHERE browser_hash=p_browser;
 RETURN jsonb_build_object('reference',o.reference,'purchase',o.purchase_id,'paid',o.transaction_id IS NOT NULL);
END $$;
CREATE FUNCTION public.spm_guest_lookup(p_browser text,p_ref text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('reference',o.reference,'purchase',o.purchase_id,'tx',o.transaction_id,'email',o.payer_email,'uid',o.account_id,'finished',o.admin_finished)
 FROM spm_control_live.guest_orders o WHERE CASE WHEN p_ref IS NOT NULL THEN o.reference=p_ref ELSE o.browser_hash=p_browser END;
$$;
CREATE FUNCTION public.spm_guest_paid(p_ref text,p_tx text,p_email text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_tx IS NULL OR p_tx !~ '^[A-Za-z0-9-]{5,100}$' OR p_email IS NULL OR length(p_email)>254 OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RETURN false; END IF;
 UPDATE spm_control_live.guest_orders SET transaction_id=p_tx,payer_email=lower(trim(p_email)) WHERE reference=p_ref
  AND (transaction_id IS NULL OR (transaction_id=p_tx AND payer_email=lower(trim(p_email))));
 RETURN FOUND;
END $$;
CREATE FUNCTION public.spm_guest_challenge(p_ref text,p_digest text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
 UPDATE spm_control_live.guest_orders SET code_digest=p_digest,expires_at=now()+interval '10 minutes',sent_at=now(),attempts=0
 WHERE reference=p_ref AND transaction_id IS NOT NULL AND account_id IS NULL AND (sent_at IS NULL OR sent_at<now()-interval '1 minute');
 RETURN FOUND;
END $$;
CREATE FUNCTION public.spm_guest_check_code(p_ref text,p_digest text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o spm_control_live.guest_orders;
BEGIN
 UPDATE spm_control_live.guest_orders SET attempts=attempts+1 WHERE reference=p_ref AND account_id IS NULL AND expires_at>now() AND attempts<5 RETURNING * INTO o;
 IF FOUND AND o.code_digest=p_digest THEN RETURN o.payer_email; END IF;
 RETURN NULL;
END $$;
CREATE FUNCTION public.spm_guest_activate(p_ref text,p_digest text,p_user uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o spm_control_live.guest_orders;
BEGIN
 SELECT * INTO o FROM spm_control_live.guest_orders WHERE reference=p_ref AND transaction_id IS NOT NULL FOR UPDATE;
 IF NOT FOUND OR o.payer_email IS NULL OR o.code_digest IS NULL OR p_digest IS DISTINCT FROM o.code_digest OR o.expires_at<=now() OR o.attempts NOT BETWEEN 1 AND 5 THEN RETURN false; END IF;
 IF o.account_id IS NOT NULL OR NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=p_user AND NOT u.is_anonymous AND lower(u.email)=o.payer_email AND u.email_confirmed_at IS NOT NULL) THEN RETURN false; END IF;
 INSERT INTO spm_control_live.entitlements(user_id,guest_reference) VALUES(p_user,p_ref) ON CONFLICT(user_id) DO NOTHING;
 IF NOT EXISTS(SELECT 1 FROM spm_control_live.entitlements WHERE user_id=p_user AND state='active') THEN RAISE EXCEPTION 'Access unavailable'; END IF;
 UPDATE spm_control_live.guest_orders SET account_id=p_user,code_digest=NULL,expires_at=NULL,next_check=now() WHERE reference=p_ref;
 RETURN true;
END $$;
CREATE FUNCTION public.spm_guest_delivered(p_ref text,p_uid uuid,p_tx text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN UPDATE spm_control_live.guest_orders SET admin_finished=true WHERE reference=p_ref AND account_id=p_uid AND transaction_id=p_tx; RETURN FOUND; END $$;
CREATE FUNCTION public.spm_guest_due()
RETURNS TABLE(ref text) LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH selected AS (SELECT reference FROM spm_control_live.guest_orders WHERE (transaction_id IS NULL OR (account_id IS NOT NULL AND NOT admin_finished)) AND next_check<=now() ORDER BY next_check LIMIT 12 FOR UPDATE SKIP LOCKED)
 UPDATE spm_control_live.guest_orders o SET next_check=now()+CASE WHEN o.created_at<now()-interval '2 days' AND o.transaction_id IS NULL THEN interval '1 day' WHEN o.created_at<now()-interval '3 hours' AND o.transaction_id IS NULL THEN interval '20 minutes' ELSE interval '2 minutes' END FROM selected WHERE selected.reference=o.reference RETURNING o.reference;
$$;
REVOKE ALL ON FUNCTION public.spm_guest_purchase(text),public.spm_guest_lookup(text,text),public.spm_guest_paid(text,text,text),public.spm_guest_challenge(text,text),public.spm_guest_check_code(text,text),public.spm_guest_activate(text,text,uuid),public.spm_guest_delivered(text,uuid,text),public.spm_guest_due() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_guest_purchase(text),public.spm_guest_lookup(text,text),public.spm_guest_paid(text,text,text),public.spm_guest_challenge(text,text),public.spm_guest_check_code(text,text),public.spm_guest_activate(text,text,uuid),public.spm_guest_delivered(text,uuid,text),public.spm_guest_due() TO service_role;
