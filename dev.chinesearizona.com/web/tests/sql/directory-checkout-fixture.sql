\ir directory-review-fixture.sql
\ir ../../supabase/migrations/20260419_setup_directory_ads.sql
\ir ../../supabase/migrations/20261126_setup_listing_plans.sql
grant select, insert, update on public.directory_ad_campaigns, public.directory_listing_plans to service_role;
update public.businesses set owner_profile_id = '00000000-0000-0000-0000-000000000002', verification_state = 'claimed';
\ir ../../supabase/migrations/20261226001356_directory_checkout_receipts.sql
-- Mirror the local API role. It has only table permissions and policies,
-- never owner rights or a global RLS bypass.
alter role service_role nobypassrls;
grant select, insert on public.directory_ad_events to service_role;
revoke insert, update on public.business_categories from service_role;
do $$ declare tbl text;
begin
  foreach tbl in array array['businesses','business_categories','directory_ad_campaigns',
      'directory_listing_plans','directory_checkout_receipts','directory_ad_events'] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('create policy directory_backend on public.%I for all to service_role using (true) with check (true)', tbl);
  end loop;
end $$;
