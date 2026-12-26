-- The existing reports queue stores spam/abuse categories. Keep untrusted
-- correction notes, sources and editorial decisions private and separate.
create table public.business_corrections (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete set null,
  business_slug text not null check (char_length(business_slug) between 1 and 200),
  field text not null check (field in ('phone','website','menu_url','address','hours_json','languages','status')),
  observed_value jsonb,
  reader_note text not null check (char_length(btrim(reader_note)) between 2 and 500),
  reported_source text check (char_length(reported_source) <= 300),
  created_at timestamptz not null default now(),
  priority smallint generated always as
    (case when field = 'status' then 0 when field in ('phone', 'website', 'address') then 1 else 2 end) stored,
  status text not null default 'pending' check (status in ('pending','applied','dismissed','verified')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_source text check (char_length(btrim(review_source)) between 3 and 300),
  published_value jsonb,
  next_review_at timestamptz,
  check ((status = 'pending' and reviewed_at is null and review_source is null)
    or (status <> 'pending' and reviewed_at is not null and review_source is not null))
);
alter table public.business_corrections enable row level security;
revoke all on table public.business_corrections from public;
create index business_corrections_pending on public.business_corrections (priority, created_at) where status = 'pending';
create index business_corrections_reviewed on public.business_corrections (reviewed_at desc) where status <> 'pending';
create index business_corrections_listing on public.business_corrections (business_id, field);
create index business_corrections_reviewer on public.business_corrections (reviewed_by);
create index business_corrections_followup on public.business_corrections (next_review_at) where next_review_at is not null;

-- Never apply the reader's wording. Only an independent, validated staff
-- value may be written, provided the field hasn't changed since submission.
create function public.review_business_correction(
  p_id uuid, p_actor_id uuid, p_field text, p_decision text, p_source text, p_value jsonb
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  c public.business_corrections%rowtype;
  b public.businesses%rowtype;
  reviewer_role text;
  previous jsonb;
  replacement jsonb := coalesce(p_value, 'null'::jsonb);
  new_text text := p_value #>> '{}';
  audit jsonb;
  next_check timestamptz;
begin
  select role into reviewer_role from public.profiles
    where id = p_actor_id and role in ('admin', 'moderator') and auth_user_id is not null for share;
  if not found then raise exception 'Staff required' using errcode = '42501'; end if;
  select * into c from public.business_corrections where id = p_id and
    (status = 'pending' or next_review_at <= now()) for update;
  if not found or c.field is distinct from p_field then return 'conflict'; end if;
  if p_decision = 'verified' and c.status = 'pending' then return 'conflict'; end if;
  if c.status <> 'pending' then
    c.observed_value := c.published_value;
  end if;
  if coalesce(char_length(btrim(p_source)), 0) not between 3 and 300
    or p_decision is null or p_decision not in ('applied', 'dismissed', 'verified') then
    raise exception 'Review evidence required';
  end if;
  if p_decision in ('applied','verified') then
    select * into b from public.businesses where id = c.business_id for update;
    if not found or b.slug <> c.business_slug or b.status <> 'live' then return 'conflict'; end if;
    previous := to_jsonb(b) -> c.field;
    if previous is distinct from coalesce(c.observed_value, 'null'::jsonb) or (p_decision = 'applied' and previous = replacement) then
      return 'conflict';
    end if;
    audit := jsonb_build_object(c.field, jsonb_build_object('from', previous, 'to', replacement));
    if p_decision = 'verified' then
      replacement := previous;
    elsif c.field = 'status' then
      if replacement <> '"suppressed"'::jsonb then raise exception 'Closure may only suppress'; end if;
      update public.businesses set status = 'suppressed', last_updated = now() where id = b.id;
    elsif c.field = 'hours_json' then
      if jsonb_typeof(replacement) <> 'array' or jsonb_array_length(replacement) > 14 or exists(
        select from jsonb_array_elements(replacement) h
        where coalesce(char_length(h->>'label'),0) not between 1 and 80 or
              coalesce(char_length(h->>'value'),0) not between 1 and 80
      ) then raise exception 'Invalid hours'; end if;
      update public.businesses set hours_json = replacement, last_updated = now() where id = b.id;
    elsif c.field = 'languages' then
      if jsonb_typeof(replacement) <> 'array' or jsonb_array_length(replacement) > 30 or exists(
        select from jsonb_array_elements_text(replacement) lang
        where lang is null or (lang not in ('Mandarin','Cantonese','Taiwanese','Chinese','English')
          and not lang = any(b.languages))
      ) then raise exception 'Invalid languages'; end if;
      update public.businesses set languages = array(select jsonb_array_elements_text(replacement)), last_updated = now()
        where id = b.id;
    else
      if jsonb_typeof(replacement) not in ('null','string') then raise exception 'Invalid value'; end if;
      if c.field = 'address' then
        if coalesce(char_length(btrim(new_text)), 0) not between 2 and 200 then raise exception 'Invalid address'; end if;
        -- An old pin must never direct readers to the previous address.
        if b.lat is not null or b.lng is not null then
          audit := audit || jsonb_build_object('lat', jsonb_build_object('from', b.lat, 'to', null),
                                               'lng', jsonb_build_object('from', b.lng, 'to', null));
        end if;
        update public.businesses set address = new_text, lat = null, lng = null, last_updated = now() where id = b.id;
      elsif c.field = 'phone' then
        if new_text is not null and (char_length(new_text) > 40
          or char_length(regexp_replace(new_text, '[^0-9]', '', 'g')) < 7) then raise exception 'Invalid phone'; end if;
        update public.businesses set phone = new_text, last_updated = now() where id = b.id;
      elsif c.field in ('website', 'menu_url') then
        if new_text is not null and (char_length(new_text) > 300 or new_text !~ '^https?://[^ ]+$') then
          raise exception 'Invalid URL';
        end if;
        update public.businesses set
          website = case when c.field = 'website' then new_text else website end,
          menu_url = case when c.field = 'menu_url' then new_text else menu_url end,
          last_updated = now() where id = b.id;
      else raise exception 'Unsupported field';
      end if;
    end if;
    if p_decision = 'applied' then
      insert into public.business_edit_log (business_id, business_slug, profile_id, actor_role, changes)
        values (b.id, b.slug, p_actor_id, reviewer_role, audit);
    end if;
    -- Keep only the latest outstanding review date for a given field.
    update public.business_corrections set next_review_at = null
      where business_id = b.id and (field = c.field or c.field = 'status') and next_review_at is not null;
    next_check := case when c.field = 'status' then null
      when c.field in ('hours_json','phone','menu_url') then now() + interval '90 days'
      else now() + interval '180 days' end;
  end if;
  -- A follow-up is a new decision; never overwrite the initial evidence.
  if c.status <> 'pending' then
    update public.business_corrections set next_review_at = null where id = c.id;
    insert into public.business_corrections (business_id, business_slug, field, observed_value, reader_note)
      values (c.business_id, c.business_slug, c.field, c.observed_value, 'Staff recheck') returning id into c.id;
  end if;
  update public.business_corrections set status = p_decision, reviewed_by = p_actor_id, reviewed_at = now(),
    review_source = btrim(p_source), published_value = case when p_decision <> 'dismissed' then replacement end,
    next_review_at = next_check where id = c.id;
  return p_decision;
end;
$$;
revoke all on function public.review_business_correction(uuid,uuid,text,text,text,jsonb) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists(select from pg_roles where rolname = r) then
      execute format('revoke all on table public.business_corrections from %I', r);
      execute format('revoke all on function public.review_business_correction(uuid,uuid,text,text,text,jsonb) from %I', r);
    end if;
  end loop;
  if exists(select from pg_roles where rolname = 'service_role') then
    grant select, insert, update on public.business_corrections to service_role;
    grant execute on function public.review_business_correction(uuid,uuid,text,text,text,jsonb) to service_role;
  end if;
end;
$$;
