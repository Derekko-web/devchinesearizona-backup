-- #686. Store only daily counters from closed vocabularies. No free-form
-- path, listing, visitor, query, referrer, form text or device identifier.
-- Reapplying a rolled-back release restores the same counters, table grants
-- and local role policy. An unrelated archive must never replace live data.
do $$ begin
  if to_regclass('directory_metric_archive.directory_metric_daily') is not null then
    if to_regclass('public.directory_metric_daily') is not null then
      raise exception 'Reconcile the current and archived counters before restoring';
    end if;
    alter table directory_metric_archive.directory_metric_daily set schema public;
  end if;
end $$;
create table if not exists public.directory_metric_daily (
  metric_day date not null default (now() at time zone 'America/Phoenix')::date,
  action text not null check (action in (
    'tagged_landing', 'search_hits', 'search_empty', 'filter_hits', 'filter_empty',
    'directory_click', 'guide_click', 'community_click', 'claim_click',
    'call_tap', 'directions_tap', 'website_tap', 'inquiry_saved', 'claim_submission', 'report_submission'
  )),
  locale text not null check (locale in ('en','zh')),
  surface text not null check (surface in ('home','directory','category','listing','guides','community','claim','other')),
  source text not null check (source in (
    'untagged', 'wechat','newsletter','community','facebook','instagram','xiaohongshu','line','qr','partner','google','bing'
  )),
  campaign text not null check (campaign in (
    'none', 'directory','launch','newcomers','services','health','housing','education','dining','weekly','claim','new-year'
  )),
  total bigint not null default 1 check (total > 0),
  check (source <> 'untagged' or (campaign = 'none' and action <> 'tagged_landing')),
  primary key (metric_day, action, locale, surface, source, campaign)
);
alter table public.directory_metric_daily enable row level security;

create function public.record_directory_metric(
  p_action text, p_locale text, p_surface text, p_source text, p_campaign text
) returns void language sql security invoker set search_path = '' as $$
  insert into public.directory_metric_daily as counter (action, locale, surface, source, campaign)
  values (p_action, p_locale, p_surface, p_source, p_campaign)
  on conflict (metric_day, action, locale, surface, source, campaign)
  do update set total = counter.total + 1;
$$;

-- Return one value so that the REST row cap cannot silently truncate totals.
create function public.directory_metric_report()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(counts)), '[]'::jsonb)
  from (
    select action, locale, surface, source, campaign, sum(total) as total
    from public.directory_metric_daily
    where metric_day between date_trunc('month', now() at time zone 'America/Phoenix')::date
                         and (now() at time zone 'America/Phoenix')::date
    group by action, locale, surface, source, campaign
  ) as counts;
$$;

revoke all on table public.directory_metric_daily from public;
revoke all on function public.record_directory_metric(text,text,text,text,text), public.directory_metric_report() from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists(select from pg_roles where rolname = r) then
      execute format('revoke all on table public.directory_metric_daily from %I', r);
      execute format('revoke all on function public.record_directory_metric(text,text,text,text,text), public.directory_metric_report() from %I', r);
    end if;
  end loop;
  if exists(select from pg_roles where rolname = 'service_role') then
    grant select, insert, update (total) on public.directory_metric_daily to service_role;
    grant execute on function public.record_directory_metric(text,text,text,text,text), public.directory_metric_report() to service_role;
  end if;
end;
$$;
