-- Preserve reports and decisions out of the public API, including pending
-- items. Reviewed edits and the existing field history are left untouched.
do $$ begin
drop function if exists public.review_business_correction(uuid,uuid,text,text,text,jsonb);
create schema if not exists directory_review_archive;
revoke all on schema directory_review_archive from public;
alter table public.business_corrections set schema directory_review_archive;
end; $$;
