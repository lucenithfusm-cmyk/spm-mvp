-- Install on SPM Admin only. Configure the write-key digest and existing daily totals separately.
create schema spm_elite_metrics;
revoke all on schema spm_elite_metrics from public,anon,authenticated;
grant usage on schema spm_elite_metrics to anon,authenticated;

create table spm_elite_metrics.config(
 singleton boolean primary key default true check(singleton),
 enabled_at timestamptz not null default now(), key_digest bytea not null check(octet_length(key_digest)=32)
);
create table spm_elite_metrics.prior(day date primary key, completions integer not null check(completions>=0));
create table spm_elite_metrics.visits(
 journey text primary key check(journey ~ '^[a-f0-9]{64}$'),
 visitor text not null check(visitor ~ '^[a-f0-9]{64}$'),
 source text not null check(source in ('tiktok_paid','tiktok_profile','tiktok_other','other')),
 step smallint not null check(step between 1 and 12),
 ordinal smallint check(ordinal between 1 and 200),
 started timestamptz not null default now(), touched timestamptz not null default now()
);
create index elite_visit_period on spm_elite_metrics.visits(started);
create table spm_elite_metrics.links(
 proof text primary key check(proof ~ '^[a-f0-9]{64}$'),
 journey text not null references spm_elite_metrics.visits(journey) on delete cascade
);
create index elite_links_visit on spm_elite_metrics.links(journey);
create table spm_elite_metrics.orders(
 fingerprint text primary key check(fingerprint ~ '^[a-f0-9]{64}$'),
 journey text not null references spm_elite_metrics.visits(journey) on delete cascade
);
create index elite_orders_visit on spm_elite_metrics.orders(journey);
revoke all on all tables in schema spm_elite_metrics from public,anon,authenticated;
alter table spm_elite_metrics.config enable row level security;
alter table spm_elite_metrics.prior enable row level security;
alter table spm_elite_metrics.visits enable row level security;
alter table spm_elite_metrics.links enable row level security;
alter table spm_elite_metrics.orders enable row level security;

create function spm_elite_metrics.record_event(e jsonb) returns boolean
language plpgsql security definer set search_path='' as $code$
declare
 credential text := nullif(current_setting('request.headers',true),'')::jsonb->>'x-spm-measure-key';
 n smallint;
 j text;
 pos smallint;
begin
 if credential is null or credential !~ '^[a-f0-9]{64}$' or not exists(
  select from spm_elite_metrics.config c where c.singleton and c.key_digest=extensions.digest(credential,'sha256')
 ) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if e->>'stage'='check' then return true; end if;
 n:=array_position(array['entry','start','goals','q1','q2','q3','q4','review','complete','report','intent','checkout'],e->>'stage');
 if n is null then return false; end if;
 if n<=9 then
  if n between 4 and 7 then pos:=(e->>'position')::smallint; end if;
  insert into spm_elite_metrics.visits as v(journey,visitor,source,step,ordinal)
    values(e->>'journey',e->>'visitor',e->>'source',n,pos)
  on conflict(journey) do update set
    touched=greatest(v.touched,now()), step=greatest(v.step,excluded.step),
    ordinal=case when excluded.step>v.step then excluded.ordinal
                 when excluded.step=v.step then greatest(v.ordinal,excluded.ordinal) else v.ordinal end
    where v.visitor=excluded.visitor and v.source=excluded.source
      and v.started>=now()-interval '7 days' and v.step<=9 and (v.step<9 or n=9)
  returning journey into j;
  if j is not null and n=9 then
   insert into spm_elite_metrics.links(proof,journey) values(e->>'link',j) on conflict do nothing;
  end if;
 else
  update spm_elite_metrics.visits v set touched=greatest(v.touched,now()), step=greatest(v.step,n)
    from spm_elite_metrics.links l
    where l.proof=e->>'link' and v.journey=l.journey and v.started>=now()-interval '7 days'
  returning v.journey into j;
  if j is not null and n=12 then
   insert into spm_elite_metrics.orders(fingerprint,journey) values(e->>'order',j) on conflict do nothing;
  end if;
 end if;
 return j is not null;
end $code$;
revoke all on function spm_elite_metrics.record_event(jsonb) from public,anon,authenticated;
grant execute on function spm_elite_metrics.record_event(jsonb) to anon;
create function public.spm_elite_journey_write_v1(p_event jsonb) returns boolean
 language sql volatile security invoker set search_path='' as $$select spm_elite_metrics.record_event(p_event)$$;
revoke all on function public.spm_elite_journey_write_v1(jsonb) from public,anon,authenticated;
grant execute on function public.spm_elite_journey_write_v1(jsonb) to anon;

-- Restricted aggregate function. The only public reader is the existing MFA owner role.
create function spm_elite_metrics.summarize(p_days int) returns jsonb
language plpgsql stable security invoker set search_path='' as $code$
declare
 day0 date; t0 timestamptz; result jsonb;
begin
 if p_days is null or p_days not in (1,7,30) then raise exception 'INVALID_PERIOD' using errcode='22023'; end if;
 day0:=(now() at time zone 'America/Bogota')::date-(p_days-1);
 select greatest(day0::timestamp at time zone 'America/Bogota',c.enabled_at) into strict t0 from spm_elite_metrics.config c where singleton;
 with verified as (
  select distinct m.journey from public.spm_elite_orders o
   join spm_elite_metrics.orders m on m.fingerprint=encode(extensions.digest(o.reference,'sha256'),'hex')
   join public.sales s on s.id=o.sale_id
   join public.payments p on p.id=o.payment_id and p.sale_id=s.id
   where s.status='approved' and p.status='approved' and s.channel='wompi' and p.provider='wompi'
     and s.reference=o.reference and s.currency='COP' and p.currency='COP'
     and s.total_minor=o.amount_minor and p.amount_minor=o.amount_minor and o.amount_minor>0
 ), grouped as materialized (
  select g.src,v.visitor,v.ordinal,case when a.journey is null then v.step else 13 end as step,
         v.touched<=now()-interval '24 hours' as idle
  from spm_elite_metrics.visits v left join verified a on v.journey=a.journey
  cross join lateral (values(v.source),('all'),(case when v.source<>'other' then 'tiktok' end)) as g(src)
  where g.src is not null and v.started>=t0 and v.started<=now()
 ), totals as (
  select o.src as source,level.stage,level.n,count(distinct g.visitor) as visitors,count(g.visitor) as journeys,
    count(*) filter(where g.step=level.n and level.n<13 and g.idle) as stalled,
    count(*) filter(where g.step=level.n and level.n<13 and not g.idle) as active
  from unnest(array['all','tiktok','tiktok_paid','tiktok_profile','tiktok_other','other']) o(src)
  cross join unnest(array['entry','start','goals','q1','q2','q3','q4','review','complete','report','intent','checkout','paid'])
      with ordinality as level(stage,n)
  left join grouped g on g.src=o.src and g.step>=level.n
  group by o.src,level.stage,level.n
 ), lost as (
  select g.src as source,g.ordinal as position,count(*) as stalled from grouped g
  where g.step between 4 and 7 and g.ordinal is not null and g.idle group by g.src,g.ordinal
 )
 select jsonb_build_object('since',t0,'as_of',now(),
  'historical',(select coalesce(sum(completions),0) from spm_elite_metrics.prior where day>=day0 and day<=(now() at time zone 'America/Bogota')::date),
  'rows',(select jsonb_agg(to_jsonb(x)-'n' order by x.source,x.n) from totals x),
  'positions',coalesce((select jsonb_agg(to_jsonb(x) order by x.source,x.position) from lost x),'[]'::jsonb))
 into result;
 return result;
end $code$;
revoke all on function spm_elite_metrics.summarize(int) from public,anon,authenticated;

create function spm_elite_metrics.owner_report(p_days int) returns jsonb
language plpgsql stable security definer set search_path='' as $code$
begin
 if auth.uid() is null or (auth.jwt()->>'aal') is distinct from 'aal2'
 or not exists(select 1 from public.admin_members m where m.user_id=auth.uid() and m.active and m.role='owner') then
   raise exception 'OWNER_MFA_REQUIRED' using errcode='42501';
 end if;
 return spm_elite_metrics.summarize(p_days);
end $code$;
revoke all on function spm_elite_metrics.owner_report(int) from public,anon,authenticated;
grant execute on function spm_elite_metrics.owner_report(int) to authenticated;
create function public.spm_elite_journey_report_v1(p_days int) returns jsonb
 language sql stable security invoker set search_path='' as $$select spm_elite_metrics.owner_report(p_days)$$;
revoke all on function public.spm_elite_journey_report_v1(int) from public,anon,authenticated;
grant execute on function public.spm_elite_journey_report_v1(int) to authenticated;

-- Daily expiration. Remove proof links after the resume window, keep 31 days for the 30-day report.
select cron.schedule('spm-elite-metrics-expire','17 8 * * *',$cron$
 delete from spm_elite_metrics.links l using spm_elite_metrics.visits v
   where v.journey=l.journey and v.started<now()-interval '7 days';
 delete from spm_elite_metrics.visits where started<now()-interval '31 days';
$cron$);
notify pgrst, 'reload schema';
