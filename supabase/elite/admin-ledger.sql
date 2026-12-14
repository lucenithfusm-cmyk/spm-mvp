-- Run in the existing Admin project. This adds only the Elite ledger contract.
-- The Elite product remains absent/inactive until its price and release are configured.
BEGIN;
CREATE TABLE IF NOT EXISTS public.spm_elite_orders (
 reference text PRIMARY KEY CHECK(reference ~ '^SPM-ELITE-[0-9]{8}-[A-F0-9]{16}$'),
 purchase_id uuid NOT NULL UNIQUE,
 product_id uuid NOT NULL REFERENCES public.products(id),
 amount_minor bigint NOT NULL CHECK(amount_minor>0),
 sale_id uuid UNIQUE REFERENCES public.sales(id),
 payment_id uuid UNIQUE REFERENCES public.payments(id),
 delivery_id uuid UNIQUE REFERENCES public.deliveries(id),
 account_id uuid,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.spm_elite_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.spm_elite_orders FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.spm_elite_orders TO service_role;
CREATE OR REPLACE FUNCTION public.spm_elite_sale(p jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  prod uuid; op text:=p->>'op'; ref text:=p->>'reference'; buyer uuid:=(p->>'purchase')::uuid;
  tx text:=p->>'transaction'; acct uuid:=(p->>'account')::uuid;
  o public.spm_elite_orders; ev uuid; sale uuid; item uuid; pay uuid; delivery uuid; amount bigint:=(p->>'amount')::bigint;
begin
 -- A reserved order retains its reviewed amount when the catalogue changes.
 if op='reserve' then
  select * into o from public.spm_elite_orders where reference=ref for share;
  if found then
   return o.purchase_id=buyer and o.amount_minor=amount and o.payment_id is null
    and exists(select 1 from public.products where id=o.product_id and sku='SPM-ELITE' and status='active');
  end if;
 end if;
 if op in ('ready','reserve') then
   select id into prod from public.products where sku='SPM-ELITE' and kind='program'
    and status='active' and currency='COP' and price_minor=amount and amount>0 for share;
   if prod is null then return false; end if;
   if op='ready' then return true; end if;
   insert into public.spm_elite_orders(reference,purchase_id,product_id,amount_minor) values(ref,buyer,prod,amount)
    on conflict(reference) do nothing;
   return exists(select 1 from public.spm_elite_orders where reference=ref and purchase_id=buyer and product_id=prod and amount_minor=amount and payment_id is null);
 end if;
 if tx is null or tx !~ '^[A-Za-z0-9-]{5,100}$' then return false; end if;
 select * into o from public.spm_elite_orders where reference=ref and purchase_id=buyer for update;
 if not found then return false; end if;
 if o.payment_id is not null and not exists(select 1 from public.payments a join public.sales s on s.id=a.sale_id
    where a.id=o.payment_id and a.sale_id=o.sale_id and a.provider='wompi' and a.external_id=tx and a.status='approved'
     and a.currency='COP' and a.amount_minor=o.amount_minor and s.status='approved' and s.reference=ref and s.channel='wompi')
   then return false; end if;
 if op='finish' and o.payment_id is not null and acct is not null then
   if o.account_id is not null and o.account_id<>acct then return false; end if;
   update public.deliveries set status='sent',delivered_at=now(),attempts=attempts+1 where id=o.delivery_id and status='pending';
   if not exists(select 1 from public.deliveries where id=o.delivery_id and status='sent') then return false; end if;
   update public.spm_elite_orders set account_id=acct where reference=ref;
   return true;
 end if;
 if op is distinct from 'record' or p->>'currency' is distinct from 'COP' or p->>'status' is distinct from 'APPROVED'
    or p->>'amount' is distinct from o.amount_minor::text then return false; end if;
 if o.payment_id is not null then return true; end if;
 insert into public.webhook_events(provider,event_id,status) values('wompi','wompi:prod:'||tx||':APPROVED','processed')
   on conflict(provider,event_id) do nothing returning id into ev;
 if ev is null then return false; end if;
 insert into public.sales(channel,reference,currency,total_minor,status) values('wompi',ref,'COP',o.amount_minor,'approved') returning id into sale;
 insert into public.sale_items(sale_id,product_id,quantity,unit_price_minor) values(sale,o.product_id,1,o.amount_minor) returning id into item;
 insert into public.payments(sale_id,provider,external_id,amount_minor,currency,status) values(sale,'wompi',tx,o.amount_minor,'COP','approved') returning id into pay;
 insert into public.deliveries(sale_item_id,status) values(item,'pending') returning id into delivery;
 update public.spm_elite_orders set sale_id=sale,payment_id=pay,delivery_id=delivery where reference=ref;
 insert into public.audit_log(action,entity,entity_id) values('spm_elite_payment_approved','webhook_events',ev),('spm_elite_sale_recorded','sales',sale);
 return true;
end $function$

;
REVOKE ALL ON FUNCTION public.spm_elite_sale(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spm_elite_sale(jsonb) TO service_role;
COMMIT;
