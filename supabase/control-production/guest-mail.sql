ALTER TABLE spm_control_live.guest_settings ADD COLUMN google_audience text, ADD COLUMN google_subject text,
 ADD COLUMN sender_seen_at timestamptz, ADD COLUMN sender_capacity integer NOT NULL DEFAULT 0;
CREATE TABLE spm_control_live.guest_mail (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reference text REFERENCES spm_control_live.guest_orders(reference),
 created_at timestamptz NOT NULL DEFAULT now(), lease_until timestamptz, ack_hash bytea, sent_at timestamptz
);
ALTER TABLE spm_control_live.guest_mail ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_control_live.guest_mail FROM PUBLIC,anon,authenticated;
CREATE UNIQUE INDEX spm_guest_mail_pending ON spm_control_live.guest_mail(coalesce(reference,'')) WHERE sent_at IS NULL;
CREATE FUNCTION public.spm_guest_mail_config() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('aud',google_audience,'sub',google_subject) FROM spm_control_live.guest_settings WHERE singleton;
$$;
CREATE OR REPLACE FUNCTION public.spm_guest_gateway(p_token text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('portal',coalesce(portal_hash=encode(extensions.digest(p_token,'sha256'),'hex'),false),
 'mailer',coalesce(mail_verified AND sender_capacity>0 AND sender_seen_at>now()-interval '8 minutes',false)) FROM spm_control_live.guest_settings WHERE singleton;
$$;
CREATE FUNCTION public.spm_guest_code_digest(p_ref text,p_code text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT encode(extensions.hmac('SPM otp verify v1/'||p_ref||'/'||p_code,public.spm_control_live_service_credential(),'sha256'),'hex');
$$;
CREATE FUNCTION public.spm_guest_mail_enqueue(p_ref text,p_automatic boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE o spm_control_live.guest_orders;
BEGIN
 SELECT * INTO o FROM spm_control_live.guest_orders WHERE reference=p_ref FOR UPDATE;
 IF NOT FOUND OR o.transaction_id IS NULL OR o.account_id IS NOT NULL THEN RETURN false; END IF;
 IF p_automatic AND EXISTS(SELECT 1 FROM spm_control_live.guest_mail WHERE reference=p_ref) THEN RETURN true; END IF;
 IF EXISTS(SELECT 1 FROM spm_control_live.guest_mail WHERE reference=p_ref AND (sent_at IS NULL OR sent_at>now()-interval '1 minute')) THEN RETURN true; END IF;
 INSERT INTO spm_control_live.guest_mail(reference) VALUES(p_ref) ON CONFLICT DO NOTHING; RETURN true;
END $$;
CREATE FUNCTION public.spm_guest_mail_claim(p_capacity integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j spm_control_live.guest_mail; o spm_control_live.guest_orders; recipient text; code text; ack text; raw bytea;
BEGIN
 UPDATE spm_control_live.guest_settings SET sender_seen_at=now(),sender_capacity=greatest(0,least(p_capacity,2000)) WHERE singleton;
 IF coalesce(p_capacity,0)<1 THEN RETURN NULL; END IF;
 DELETE FROM spm_control_live.guest_mail WHERE (sent_at IS NOT NULL AND created_at<now()-interval '14 days') OR
 (reference IS NULL AND created_at<now()-interval '30 minutes') OR
 (sent_at IS NULL AND EXISTS (SELECT 1 FROM spm_control_live.guest_orders o2 WHERE o2.reference=guest_mail.reference AND o2.account_id IS NOT NULL));
 SELECT * INTO j FROM spm_control_live.guest_mail WHERE sent_at IS NULL AND (lease_until IS NULL OR lease_until<now()) ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED;
 IF NOT FOUND THEN RETURN NULL; END IF;
 -- Each job has a distinct code. A lost acknowledgement can retry the same delivery without extending the code lifetime indefinitely.
 raw:=extensions.hmac('SPM mail OTP v1/'||j.id::text,public.spm_control_live_service_credential(),'sha256');
 code:=lpad(((get_byte(raw,0)::bigint*16777216+get_byte(raw,1)*65536+get_byte(raw,2)*256+get_byte(raw,3))%100000000)::text,8,'0');
 IF j.reference IS NULL THEN recipient:='spm.sexology@gmail.com';
 ELSE
  SELECT * INTO STRICT o FROM spm_control_live.guest_orders WHERE reference=j.reference AND transaction_id IS NOT NULL AND account_id IS NULL FOR UPDATE;
  recipient:=o.payer_email;
  IF j.lease_until IS NULL OR o.expires_at<=now() THEN
   UPDATE spm_control_live.guest_orders SET code_digest=public.spm_guest_code_digest(j.reference,code),sent_at=now(),expires_at=now()+interval '10 minutes',attempts=0 WHERE reference=j.reference;
  END IF;
 END IF;
 ack:=encode(extensions.gen_random_bytes(32),'hex');
 UPDATE spm_control_live.guest_mail SET lease_until=now()+interval '2 minutes',ack_hash=extensions.digest(ack,'sha256') WHERE id=j.id;
 RETURN jsonb_build_object('to',recipient,'code',code,'id',j.id,'ticket',ack,'test',j.reference IS NULL);
END $$;
CREATE FUNCTION public.spm_guest_mail_ack(p_id uuid,p_ticket text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j spm_control_live.guest_mail;
BEGIN
 UPDATE spm_control_live.guest_mail SET sent_at=now(),ack_hash=NULL,lease_until=NULL WHERE id=p_id AND sent_at IS NULL AND ack_hash=extensions.digest(p_ticket,'sha256') RETURNING * INTO j;
 IF NOT FOUND THEN RETURN false; END IF;
 IF j.reference IS NULL THEN UPDATE spm_control_live.guest_settings SET mail_verified=true WHERE singleton; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.spm_guest_mail_config(),public.spm_guest_code_digest(text,text),public.spm_guest_mail_enqueue(text,boolean),public.spm_guest_mail_claim(integer),public.spm_guest_mail_ack(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_guest_mail_config(),public.spm_guest_code_digest(text,text),public.spm_guest_mail_enqueue(text,boolean),public.spm_guest_mail_claim(integer),public.spm_guest_mail_ack(uuid,text) TO service_role;
CREATE FUNCTION public.spm_guest_register_payment(p_ref text,p_tx text,p_email text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.spm_guest_paid(p_ref,p_tx,p_email) THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM spm_control_live.guest_orders WHERE reference=p_ref AND account_id IS NOT NULL) THEN RETURN true; END IF;
 RETURN public.spm_guest_mail_enqueue(p_ref,true);
END $$;
REVOKE ALL ON FUNCTION public.spm_guest_register_payment(text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_guest_register_payment(text,text,text) TO service_role;