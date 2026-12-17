-- Only the trusted Elite broker supplies p_user, after validating a fresh sign-in.
-- This never creates a sale, imports an old assessment, or starts training.
create function public.spm_elite_continuidad(p_user uuid, p_assessment uuid, p_hash text)
returns text language plpgsql security invoker set search_path = '' as $fn$
declare
  prior uuid;
  reference_key text;
  record_data jsonb;
begin
  if p_user is null then return 'unavailable'; end if;
  -- An existing Elite member can sign in directly. No new access is granted.
  if p_assessment is null and p_hash is null and exists(
     select from spm_elite.entitlements where user_id=p_user and product_key='elite'
       and state='active' and (expires_at is null or expires_at>now())
  ) then return 'active'; end if;
  select o.id into prior
    from public.spm_payment_orders o
    join public.spm_program_access a
      on a.order_id=o.id and a.user_id=o.user_id and a.plan_id=o.plan_id
    join public.plans previous_plan
      on previous_plan.id=o.plan_id and previous_plan.user_id=o.user_id
     and previous_plan.assessment_id=o.assessment_id
     and previous_plan.performance_map_id=o.performance_map_id and previous_plan.cycle_days=28
   where o.user_id=p_user and o.environment='prod' and o.status='APPROVED'
     and o.currency='COP' and o.amount_in_cents=14900000
     -- Original SPM Digital Wellness offer, before the standalone December launches.
     and o.created_at < timestamptz '2026-12-01 00:00:00-05'
     and o.verified_at is not null and o.verified_at < timestamptz '2026-12-01 00:00:00-05'
     and nullif(btrim(o.transaction_id),'') is not null
     and a.source='wompi' and a.status='active'
   order by o.verified_at, o.id limit 1 for update of o, a;
  if prior is null then return 'unavailable'; end if;

  reference_key := 'continuidad-149/v1/' || prior::text;
  if exists(select from spm_elite.entitlements where user_id=p_user and product_key='elite'
              and state='active' and (expires_at is null or expires_at>now())) then
    return 'active';
  end if;
  -- Never revive revoked or expired Elite access.
  if exists(select from spm_elite.entitlements where user_id=p_user or source_reference=reference_key) then
    return 'unavailable';
  end if;
  if p_assessment is null and p_hash is null then return 'eligible'; end if;
  if p_assessment is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then return 'invalid'; end if;

  select a.record into record_data from spm_elite.assessments a
   where a.id=p_assessment and a.browser_hash=p_hash and a.expires_at>now()
     and a.created_at between now()-interval '30 minutes' and now() for update;
  if not found or record_data->>'id' is distinct from p_assessment::text
    or record_data->>'version' is distinct from 'spm-elite-assessment-v1'
    or record_data #>> '{consent,version}' is distinct from 'elite-assessment-consent-v1'
    or nullif(record_data #>> '{consent,at}','') is null
    or record_data #>> '{trainingSeed,assessmentData,id}' is distinct from p_assessment::text
    or jsonb_typeof(record_data #> '{trainingSeed,assessmentData,route,days}') is distinct from 'object'
    or coalesce(record_data #> '{profile,urgent}','[]'::jsonb) <> '[]'::jsonb
    or exists(select from spm_elite.entitlements where assessment_id=p_assessment)
    or exists(select from spm_elite.orders where assessment_id=p_assessment)
    then return 'invalid'; end if;
  insert into spm_elite.entitlements(user_id,assessment_id,source_reference)
    values (p_user,p_assessment,reference_key) on conflict do nothing;
  if found then return 'active'; end if;
  return 'unavailable';
end;
$fn$;
revoke all on function public.spm_elite_continuidad(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.spm_elite_continuidad(uuid,uuid,text) to service_role;
