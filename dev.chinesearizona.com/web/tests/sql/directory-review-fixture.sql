-- Disposable, empty PostgreSQL only. All changes (including test roles) are
-- rolled back by the parent test. This fixture contains no live user data.
\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create role service_role bypassrls;
\ir ../../supabase/migrations/20260417_setup_directory_schema.sql
alter table public.profiles add column auth_user_id uuid unique;
create table public.auth_profiles (id uuid primary key, role text not null);
\ir ../../supabase/migrations/20260420_add_business_claim_images.sql
\ir ../../supabase/migrations/20261129_add_business_claim_review_note.sql
\ir ../../supabase/migrations/20261130_add_business_edit_log.sql
grant select, insert, update on all tables in schema public to service_role;

insert into public.profiles (id, auth_user_id, slug, name, name_zh_tw, role, city, bio_en, bio_zh_tw)
values
('00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'staff', 'Staff', '管理', 'moderator', 'Phoenix', '', ''),
('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'owner', 'Owner', '業主', 'member', 'Phoenix', '', '');
insert into public.auth_profiles select auth_user_id, role from public.profiles;
insert into public.business_categories (id, slug, name_en, name_zh_tw, description_en, description_zh_tw, icon)
values ('20000000-0000-0000-0000-000000000001', 'dining', 'Dining', '餐飲', '', '', '');
insert into public.businesses (id, slug, category_id, name_en, short_description_en, description_en, city, region,
                              status, email, phone, address, lat, lng)
values ('30000000-0000-0000-0000-000000000001', 'test-shop', '20000000-0000-0000-0000-000000000001',
        'Test shop', '', '', 'Phoenix', 'Phoenix', 'live', 'owner@shop.test', '(480) 101-1234', 'Old address', 33, -112);
