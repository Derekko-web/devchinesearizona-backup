-- An approved claim changes the current listing link, not the signed member
-- role. Reconcile both profile labels on the next auth sync (including login).
-- Keep the existing trigger, ownership and ACL. No callable RPC is needed.
create or replace function public.sync_auth_profile_from_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  linked_profile uuid;
  synced_role text;
begin
  if tg_relid <> 'auth.users'::regclass or tg_op not in ('INSERT', 'UPDATE') then
    raise exception 'Expected the auth.users sync trigger';
  end if;

  -- Lock in claim approval order so a concurrent approval cannot be overwritten.
  select id into linked_profile from public.profiles
    where auth_user_id = new.id for no key update;

  synced_role := case
    when new.raw_app_meta_data ->> 'role' in ('editor', 'moderator', 'admin')
      then new.raw_app_meta_data ->> 'role'
    when linked_profile is not null and exists (
      select from public.businesses where owner_profile_id = linked_profile
    ) then 'business_owner'
    else 'member'
  end;

  update public.profiles set role = synced_role
    where id = linked_profile and role is distinct from synced_role;

  insert into public.auth_profiles (
    id,
    email,
    full_name,
    avatar_url,
    role
  )
  values (
    new.id,
    new.email,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), '')
    ),
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
    ),
    synced_role
  )
  on conflict (id) do update
  set
    email = excluded.email,
    full_name = excluded.full_name,
    avatar_url = excluded.avatar_url,
    role = excluded.role,
    updated_at = now();

  return new;
end;
$$;
