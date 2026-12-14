-- Apply after elite/install.sql. No sales flag or price is enabled here.
BEGIN;
CREATE TABLE IF NOT EXISTS spm_elite.orders (
 reference text PRIMARY KEY CHECK(reference ~ '^SPM-ELITE-[0-9]{8}-[A-F0-9]{16}$'),
 purchase_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 browser_hash text NOT NULL CHECK(browser_hash ~ '^[a-f0-9]{64}$'),
 assessment_id uuid NOT NULL REFERENCES spm_elite.assessments(id),
 amount_minor bigint NOT NULL CHECK(amount_minor>0),
 currency text NOT NULL CHECK(currency='COP'),
 created_at timestamptz NOT NULL DEFAULT now(),
 next_check timestamptz NOT NULL DEFAULT now(),
 checkout_until timestamptz NOT NULL DEFAULT now()+interval '24 hours',
 tx text UNIQUE CHECK(tx ~ '^[A-Za-z0-9-]{5,100}$'),
 email text, account_id uuid REFERENCES auth.users(id), finished boolean NOT NULL DEFAULT false,
 code_digest text, expires timestamptz, attempts integer NOT NULL DEFAULT 0,
 mail_id uuid, lease_until timestamptz, receipt bytea, sent_at timestamptz,
 requests integer NOT NULL DEFAULT 0,
 UNIQUE(browser_hash,assessment_id),
 CHECK(account_id IS NULL OR tx IS NOT NULL), CHECK(NOT finished OR account_id IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS spm_elite.tickets(digest bytea PRIMARY KEY,expires timestamptz NOT NULL);
ALTER TABLE spm_elite.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE spm_elite.tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spm_elite.orders,spm_elite.tickets FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON spm_elite.orders TO service_role;
GRANT SELECT,INSERT,DELETE ON spm_elite.tickets TO service_role;
CREATE OR REPLACE FUNCTION public.spm_elite_commerce(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 op text:=p->>'op'; ref text:=p->>'reference'; browser text:=p->>'browser'; mail text:=lower(trim(p->>'email'));
 o spm_elite.orders; result jsonb; token text; code text; raw bytea; account uuid:=(p->>'account')::uuid; a spm_elite.assessments; cfg spm_elite.settings;
begin
 if op='portal' then
  select jsonb_build_object('ready',sales_enabled and amount_minor>0 and coalesce((public.spm_guest_gateway('') ->> 'mailer')::boolean,false),
     'amountInCents',amount_minor,'currency',currency)
    into result from spm_elite.settings where portal_hash=p->>'hash';
  return result;
 elsif op='assessment' then
  select * into a from spm_elite.assessments where browser_hash=p->>'assessmentHash' and expires_at>now();
  select * into cfg from spm_elite.settings where sales_enabled and amount_minor>0;
  if a.id is null or cfg.singleton is null or coalesce(jsonb_array_length(a.record->'profile'->'urgent'),0)>0 then return null; end if;
  return jsonb_build_object('assessmentId',a.id,'amountInCents',cfg.amount_minor,'currency',cfg.currency);
 elsif op='sync' then
  delete from spm_elite.tickets where digest=extensions.digest(p->>'key','sha256') and expires>now();
  if not found then return null; end if;
  with todo as (select reference from spm_elite.orders where not finished and next_check<=now()
    and ((tx is null and checkout_until>now()-interval '7 days') or account_id is not null)
    order by next_check limit 10 for update skip locked),
  taken as (update spm_elite.orders a set next_check=now()+case
     when a.account_id is not null then interval '2 minutes'
     when a.checkout_until<now() then interval '3 hours'
     when a.checkout_until<now()+interval '23 hours' then interval '15 minutes'
     else interval '2 minutes' end from todo where todo.reference=a.reference returning a.reference)
  select coalesce(jsonb_agg(reference),'[]'::jsonb) into result from taken;
  return result;
 elsif op='claim' then
  select * into o from spm_elite.orders where tx is not null and account_id is null and mail_id is not null
   and (lease_until is null or lease_until<now()) order by created_at limit 1 for update skip locked;
  if not found then return null; end if;
  raw:=extensions.hmac('SPM Elite OTP v1/'||o.mail_id::text,public.spm_control_live_service_credential(),'sha256');
  code:=lpad(((get_byte(raw,0)::bigint*16777216+get_byte(raw,1)*65536+get_byte(raw,2)*256+get_byte(raw,3))%100000000)::text,8,'0');
  token:=encode(extensions.gen_random_bytes(32),'hex');
  update spm_elite.orders set lease_until=now()+interval '2 minutes',receipt=extensions.digest(token,'sha256'),
   code_digest=public.spm_guest_code_digest(o.reference,code),
   attempts=case when lease_until is null then 0 else attempts end,
   expires=case when lease_until is null then now()+interval '10 minutes' else expires end
   where reference=o.reference;
  return jsonb_build_object('to',o.email,'code',code,'id',o.mail_id,'ticket',token,'test',false,
   'activation_url','https://spm-premium-staging.vercel.app/elite/?id='||o.tx);
 elsif op='ack' then
  update spm_elite.orders set mail_id=null,receipt=null,lease_until=null,sent_at=now()
   where mail_id=(p->>'id')::uuid and receipt=extensions.digest(p->>'ticket','sha256');
  return to_jsonb(found);
 elsif op='buy' then
  select * into cfg from spm_elite.settings where sales_enabled and amount_minor>0 for share;
  select * into a from spm_elite.assessments where browser_hash=p->>'assessmentHash' and expires_at>now() for share;
  if cfg.singleton is null or a.id is null or coalesce(jsonb_array_length(a.record->'profile'->'urgent'),0)>0
    or browser is null or browser !~ '^[a-f0-9]{64}$' then return null; end if;
  insert into spm_elite.orders as old(reference,browser_hash,assessment_id,amount_minor,currency)
  values('SPM-ELITE-'||to_char(now() at time zone 'UTC','YYYYMMDD')||'-'||upper(encode(extensions.gen_random_bytes(8),'hex')),browser,a.id,cfg.amount_minor,cfg.currency)
  on conflict(browser_hash,assessment_id) do update set
   checkout_until=case when old.tx is null and old.checkout_until<now()+interval '10 minutes' then now()+interval '24 hours' else old.checkout_until end,
   next_check=case when old.tx is null then now() else old.next_check end returning * into o;
 elsif op='lookup' then
  select * into o from spm_elite.orders where reference=ref or (ref is null and browser_hash=browser)
   order by created_at desc limit 1;
  if not found then return null; end if;
 elsif op='paid' then
  select * into o from spm_elite.orders where reference=ref for update;
  if not found then return 'false'; end if;
  if mail is null or length(mail)>254 or mail !~ '^[^[:space:]@,;<>()]+@[^[:space:]@,;<>()]+[.][^[:space:]@,;<>()]+$'
   or p->>'transaction' is null or p->>'amount' is distinct from o.amount_minor::text or p->>'currency' is distinct from 'COP'
   or p->>'status' is distinct from 'APPROVED' then return 'false'; end if;
  update spm_elite.orders set tx=p->>'transaction',email=mail,mail_id=gen_random_uuid(),requests=1 where reference=ref and tx is null;
  return to_jsonb(exists(select 1 from spm_elite.orders where reference=ref and tx=p->>'transaction' and email=mail));
 elsif op='resend' then
  update spm_elite.orders set mail_id=gen_random_uuid(),lease_until=null,requests=case when sent_at<now()-interval '1 day' then 1 else requests+1 end
   where reference=ref and account_id is null and tx is not null and mail_id is null and sent_at<now()-interval '60 seconds'
    and (requests<8 or sent_at<now()-interval '1 day');
  return to_jsonb(found);
 elsif op='check' then
  update spm_elite.orders set attempts=attempts+1 where reference=ref and tx is not null and account_id is null
    and expires>now() and attempts<5 returning * into o;
  if found and o.code_digest=p->>'digest' then return to_jsonb(o.email); end if;
  return null;
 elsif op='activate' then
  select * into o from spm_elite.orders where reference=ref and tx is not null and account_id is null and email=mail and
    code_digest=p->>'digest' and attempts between 1 and 5 and expires>now() for update;
  if not found or account is null then return 'false'; end if;
  -- The authenticated account and confirmed email come from the Edge Auth verification.
  insert into spm_elite.entitlements(user_id,source_reference,assessment_id) values(account,ref,o.assessment_id)
   on conflict(user_id) where state='active' do nothing;
  if not exists(select 1 from spm_elite.entitlements where user_id=account and state='active' and source_reference=ref and assessment_id=o.assessment_id and (expires_at is null or expires_at>now())) then raise exception 'inactive'; end if;
  update spm_elite.orders set account_id=account,code_digest=null,expires=null,mail_id=null,receipt=null,next_check=now() where reference=ref;
  return 'true';
 elsif op='finish' then
  update spm_elite.orders set finished=true where reference=ref and tx=p->>'transaction' and account_id=account;
  return to_jsonb(found);
 else raise exception 'invalid operation';
 end if;
 return jsonb_build_object('reference',o.reference,'purchase',o.purchase_id,'transaction',o.tx,'account',o.account_id,'finished',o.finished,'until',o.checkout_until,'amountInCents',o.amount_minor,'currency',o.currency,'assessmentId',o.assessment_id);
end $function$

;
REVOKE ALL ON FUNCTION public.spm_elite_commerce(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_elite_commerce(jsonb) TO service_role;
COMMIT;
