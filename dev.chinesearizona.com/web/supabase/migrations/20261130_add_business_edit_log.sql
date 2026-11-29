-- Change log for owner edits to a listing's basics (issue #576): phone,
-- website, address, opening hours and descriptions. Owners' edits go live at
-- once; each save that changes something adds one row here with the old and
-- new value of every changed column. Saving still works before this table
-- exists: the app skips the log write and reports it in the server log.

create table if not exists public.business_edit_log (
  id uuid primary key default gen_random_uuid(),
  -- Kept after the listing is removed, so the history is not lost.
  business_id uuid references public.businesses(id) on delete set null,
  business_slug text not null,
  profile_id uuid references public.profiles(id) on delete set null,
  actor_role text not null,
  -- {"phone": {"from": "...", "to": "..."}, ...}
  changes jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.business_edit_log
  drop constraint if exists business_edit_log_length_check,
  add constraint business_edit_log_length_check check (
    char_length(business_slug) between 1 and 200
    and char_length(actor_role) between 1 and 40
    and jsonb_typeof(changes) = 'object'
  );

create index if not exists business_edit_log_business_created_idx
  on public.business_edit_log (business_id, created_at desc);

-- Only the server (service role) reads or writes the log.
alter table public.business_edit_log enable row level security;

drop policy if exists "business_edit_log_no_client_access" on public.business_edit_log;
create policy "business_edit_log_no_client_access"
  on public.business_edit_log
  for all
  to anon, authenticated
  using (false)
  with check (false);
