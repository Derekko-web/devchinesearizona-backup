-- Only the server can reserve and settle a checkout. The receipt survives a
-- campaign top-up, later owner transfer, and out-of-order Stripe deliveries.
-- No Stripe payloads, names, email addresses or payment method data are kept.
do $$ begin
  if to_regclass('directory_review_archive.directory_checkout_receipts') is not null then
    alter table directory_review_archive.directory_checkout_receipts set schema public;
  end if;
end $$;

create table if not exists public.directory_checkout_receipts (
  session_id text primary key,
  checkout_ref text unique,
  payment_intent_id text unique,
  mode text not null check (mode in ('test','live','mock')),
  kind text not null check (kind in ('listing_plan','directory_ad')),
  owner_profile_id uuid not null,
  business_id uuid not null,
  amount_cents integer not null check (amount_cents > 0),
  refunded_cents integer not null default 0 check (refunded_cents between 0 and amount_cents),
  state text not null check (state in ('created','pending','failed','cancelled','paid','partial_refund','refunded','review')),
  plan_id text,
  billing_interval text,
  founding boolean,
  scope_category text,
  scope_city text,
  campaign_id uuid,
  expires_at timestamptz,
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.directory_checkout_receipts enable row level security;
revoke all on public.directory_checkout_receipts from public, anon, authenticated;
grant select, insert, update on public.directory_checkout_receipts to service_role;
create index if not exists directory_checkout_reservations
  on public.directory_checkout_receipts(plan_id, scope_category) where state in ('created','pending');
-- Enforce one payable order even under a stale transaction snapshot. The
-- application still serializes requests to return a useful conflict response.
create unique index if not exists directory_checkout_open_order
  on public.directory_checkout_receipts(business_id, mode, kind, coalesce(plan_id,''))
  where state in ('created','pending','review');
create index if not exists directory_checkout_campaigns
  on public.directory_checkout_receipts(campaign_id) where campaign_id is not null;

-- A null session is a legacy manual contract. Keep test and development
-- credits, founding prices, term extensions and category caps separate.
create or replace function public.directory_contract_mode(session_id text)
returns text language sql immutable security invoker set search_path = '' as $$
  select case
    when session_id is null or starts_with(session_id, 'cs_live_') then 'live'
    when starts_with(session_id, 'cs_test_') then 'test'
    when starts_with(session_id, 'mock_') then 'mock'
  end
$$;
revoke all on function public.directory_contract_mode(text) from public, anon, authenticated;
grant execute on function public.directory_contract_mode(text) to service_role;

-- Keep known historical sessions idempotent. Older ad rows only hold the
-- latest payment ID. Reconcile earlier top-ups separately before go-live.
insert into public.directory_checkout_receipts
  (session_id, payment_intent_id, mode, kind, owner_profile_id, business_id, amount_cents,
   state, plan_id, billing_interval, founding, scope_category, applied_at, created_at)
select stripe_checkout_session_id, stripe_payment_intent_id,
       public.directory_contract_mode(stripe_checkout_session_id),
       'listing_plan', owner_profile_id, business_id, amount_cents,
       case when status = 'cancelled' then 'cancelled' else 'paid' end,
       plan_id, billing_interval, founding, scope_category, created_at, created_at
from public.directory_listing_plans where stripe_checkout_session_id is not null and amount_cents > 0
  and public.directory_contract_mode(stripe_checkout_session_id) is not null
on conflict do nothing;
insert into public.directory_checkout_receipts
  (session_id, payment_intent_id, mode, kind, owner_profile_id, business_id, amount_cents,
   state, scope_category, scope_city, campaign_id, applied_at, created_at)
select stripe_checkout_session_id, stripe_payment_intent_id,
       public.directory_contract_mode(stripe_checkout_session_id),
       'directory_ad', owner_profile_id, business_id, budget_cents,
       case when status = 'cancelled' then 'cancelled' else 'paid' end,
       scope_category, scope_city, id, created_at, created_at
from public.directory_ad_campaigns where stripe_checkout_session_id is not null and status <> 'pending_payment'
  and public.directory_contract_mode(stripe_checkout_session_id) is not null
on conflict do nothing;

create or replace function public.apply_directory_checkout(p_event jsonb)
returns text language plpgsql security invoker set search_path = '' set timezone = 'UTC' as $$
declare
  action text := p_event->>'action';
  reference text := nullif(p_event->>'checkout_ref', '');
  session_key text := nullif(p_event->>'session_id', '');
  intent text := nullif(p_event->>'payment_intent_id', '');
  amount integer := (p_event->>'amount_cents')::integer;
  receipt public.directory_checkout_receipts%rowtype;
  campaign public.directory_ad_campaigns%rowtype;
  eligible boolean;
  available boolean;
  term_start timestamptz;
  refunded integer;
  new_state text;
begin
  if action = 'ready' then return 'ready_v2'; end if;

  if action = 'refund' then
    if intent is null then return 'ignored'; end if;
    -- The Charge may arrive before settlement. Link it by the random reference
    -- copied from the server-created PaymentIntent metadata in that case.
    select * into receipt from public.directory_checkout_receipts
    where mode = p_event->>'mode' and (payment_intent_id = intent
      or (payment_intent_id is null and checkout_ref = reference)) for update;
    if not found then return 'ignored'; end if;
    if amount is null or amount <= 0 or (receipt.checkout_ref is not null and amount is distinct from receipt.amount_cents)
      or amount > receipt.amount_cents then raise exception 'Refund amount mismatch'; end if;
    refunded := (p_event->>'refunded_cents')::integer;
    if refunded <= receipt.refunded_cents then return 'duplicate'; end if;
    if refunded is null or refunded > amount then raise exception 'Invalid refund'; end if;

    new_state := case
      when refunded = amount then 'refunded'
      when receipt.state in ('paid','partial_refund') then 'partial_refund'
      else receipt.state end;
    if receipt.kind = 'listing_plan' and new_state = 'refunded' then
      update public.directory_listing_plans set status = 'cancelled', updated_at = now()
      where stripe_checkout_session_id = receipt.session_id;
    elsif receipt.kind = 'directory_ad' and receipt.campaign_id is not null
        and receipt.applied_at is not null then
      -- Budget is gross historical spend capacity. Revoke only the additional
      -- refunded credit and never restore a paused, cancelled or expired ad.
      select * into campaign from public.directory_ad_campaigns where id = receipt.campaign_id for update;
      if found then
        if public.directory_contract_mode(campaign.stripe_checkout_session_id) is distinct from receipt.mode
          then raise exception 'Campaign payment mode mismatch'; end if;
        campaign.remaining_budget_cents := greatest(0, campaign.remaining_budget_cents - (refunded - receipt.refunded_cents));
        update public.directory_ad_campaigns set
          remaining_budget_cents = campaign.remaining_budget_cents,
          status = case
            when status in ('cancelled','expired') then status
            when (select coalesce(sum(refunded_cents), 0) from public.directory_checkout_receipts
                  where campaign_id = receipt.campaign_id and mode = receipt.mode and applied_at is not null and session_id <> receipt.session_id) + refunded >= budget_cents then 'cancelled'
            when status = 'paused' then 'paused'
            when campaign.remaining_budget_cents < cost_per_click_cents then 'exhausted'
            else status end,
          updated_at = now() where id = campaign.id;
      end if;
    end if;
    update public.directory_checkout_receipts set state = new_state, payment_intent_id = intent,
      refunded_cents = refunded, updated_at = now() where session_id = receipt.session_id;
    return new_state;
  end if;

  if action in ('prepare','mock') then
    if (action = 'mock') is distinct from (p_event->>'mode' = 'mock') or reference is null
        or (action = 'mock' and session_key is distinct from 'mock_' || reference)
        or (action = 'prepare' and (session_key is not null
          or ((p_event->>'expires_at')::timestamptz > now()) is not true))
      then raise exception 'Invalid checkout reservation'; end if;

    -- Before any Checkout URL can exist, serialize competing orders for
    -- this business and product, including different amounts or intervals.
    -- A local clock cannot establish whether a transfer is still pending.
    perform pg_advisory_xact_lock(hashtextextended('directory-order-' ||
      (p_event->>'business_id')::uuid::text || '-' || (p_event->>'kind'), 0));
    if exists (
      select from public.directory_checkout_receipts
        where business_id = (p_event->>'business_id')::uuid and kind = p_event->>'kind'
          and mode = p_event->>'mode' and plan_id is not distinct from p_event->>'plan_id'
          and state in ('created','pending','review')
    ) then return 'busy'; end if;

    insert into public.directory_checkout_receipts
      (session_id, checkout_ref, mode, kind, owner_profile_id, business_id, amount_cents,
       state, plan_id, billing_interval, founding, scope_category, scope_city, campaign_id, expires_at)
    values (coalesce(session_key, 'hold_' || reference), reference, p_event->>'mode', p_event->>'kind',
      (p_event->>'owner_profile_id')::uuid, (p_event->>'business_id')::uuid, amount, 'created',
      p_event->>'plan_id', p_event->>'billing_interval', (p_event->>'founding')::boolean,
      nullif(p_event->>'scope_category',''), p_event->>'scope_city', (p_event->>'campaign_id')::uuid,
      (p_event->>'expires_at')::timestamptz) returning * into receipt;
  else
    if action not in ('bind','pending','failed','cancelled','paid') or session_key is null
        or p_event->>'mode' not in ('live','test')
        or public.directory_contract_mode(session_key) is distinct from p_event->>'mode'
      then return 'ignored'; end if;
    -- A verified event can precede the bind response or follow a network
    -- failure. Bind only one exact session to the server-created reference.
    select * into receipt from public.directory_checkout_receipts
      where checkout_ref = reference and mode = p_event->>'mode' and kind = p_event->>'kind'
        and session_id in (session_key, 'hold_' || reference) for update;
    if not found then return 'ignored'; end if;
    if receipt.amount_cents is distinct from amount
        or receipt.owner_profile_id::text is distinct from p_event->>'owner_profile_id'
        or receipt.business_id::text is distinct from p_event->>'business_id'
        or (receipt.payment_intent_id is not null and intent is not null and receipt.payment_intent_id <> intent)
      then raise exception 'Checkout mismatch'; end if;
    if receipt.session_id = 'hold_' || reference then
      if receipt.plan_id is distinct from p_event->>'plan_id'
          or receipt.billing_interval is distinct from p_event->>'billing_interval'
          or receipt.founding is distinct from (p_event->>'founding')::boolean
          or receipt.scope_category is distinct from nullif(p_event->>'scope_category','')
          or receipt.scope_city is distinct from p_event->>'scope_city'
          or receipt.campaign_id is distinct from (p_event->>'campaign_id')::uuid
        then raise exception 'Checkout order mismatch'; end if;
      update public.directory_checkout_receipts set session_id = session_key, updated_at = now()
        where session_id = receipt.session_id returning * into strict receipt;
    end if;
    if action = 'bind' then
      if receipt.expires_at is distinct from (p_event->>'expires_at')::timestamptz
          or receipt.expires_at <= now() then raise exception 'Invalid session expiry'; end if;
      return receipt.state;
    end if;

    if receipt.state in ('paid','partial_refund') then return 'duplicate'; end if;
    if receipt.state <> 'created' and receipt.state <> 'pending' then return receipt.state; end if;
    -- A delayed payment retains its reservation, even after the original
    -- Checkout window ends. Only a confirmed failure can release it early.
    if receipt.state = 'pending' and action = 'cancelled' then return 'pending'; end if;
    if action in ('failed','cancelled','pending') then
      update public.directory_checkout_receipts set state = action,
        payment_intent_id = coalesce(intent, payment_intent_id), updated_at = now()
        where session_id = receipt.session_id;
      return action;
    end if;
    if action is distinct from 'paid' then raise exception 'Invalid checkout state'; end if;
  end if;

  -- Serialize the category and founding caps before checking inventory, and
  -- lock the current owner through activation and term extension.
  if receipt.kind = 'listing_plan' then
    perform pg_advisory_xact_lock(hashtextextended('directory-plan-' || receipt.plan_id, 0));
  end if;
  select true into eligible from public.businesses b join public.business_categories c on c.id = b.category_id
    where b.id = receipt.business_id and b.owner_profile_id = receipt.owner_profile_id
      and b.slug = p_event->>'business_slug' and b.status = 'live'
      and b.verification_state in ('claimed','editor_verified')
      and (receipt.plan_id = 'enhanced-listing' or c.slug = receipt.scope_category)
      and (receipt.kind = 'listing_plan' or b.city = receipt.scope_city)
    for update of b;
  available := coalesce(eligible, false) and (p_event->>'eligible')::boolean is true;

  if receipt.kind = 'directory_ad' then
    if receipt.campaign_id is not null then
      select * into campaign from public.directory_ad_campaigns where id = receipt.campaign_id
        and business_id = receipt.business_id and owner_profile_id = receipt.owner_profile_id
        and scope_city = receipt.scope_city and scope_category = receipt.scope_category
        and public.directory_contract_mode(stripe_checkout_session_id) = receipt.mode
        and ends_at > now() and status in ('active','paused','exhausted') for update;
      available := available and found;
    else
      available := available and not exists (select from public.directory_ad_campaigns
        where business_id = receipt.business_id and status in ('active','paused','exhausted') and ends_at > now()
          and public.directory_contract_mode(stripe_checkout_session_id) = receipt.mode);
    end if;
  else
    -- Count current terms and other outstanding, payable sessions once per
    -- business. A delayed payment retains its reservation until settlement.
    if receipt.plan_id = 'sponsored-category' then
      available := available and (select count(*) from (
        select business_id from public.directory_listing_plans where plan_id = receipt.plan_id
          and public.directory_contract_mode(stripe_checkout_session_id) = receipt.mode
          and scope_category = receipt.scope_category and status = 'active' and ends_at > now()
        union select business_id from public.directory_checkout_receipts where plan_id = receipt.plan_id and mode = receipt.mode
          and scope_category = receipt.scope_category and state in ('created','pending')
      ) slots where business_id <> receipt.business_id) < 3;
    end if;
    if receipt.founding then
      available := available and (select count(*) from (
        select business_id from public.directory_listing_plans where plan_id = receipt.plan_id
          and public.directory_contract_mode(stripe_checkout_session_id) = receipt.mode and founding
        union select business_id from public.directory_checkout_receipts where plan_id = receipt.plan_id and mode = receipt.mode and founding
          and state in ('created','pending')
      ) spots where business_id <> receipt.business_id) < 10;
    end if;
  end if;
  if not available then
    if action in ('prepare','mock') then raise exception 'Checkout unavailable'; end if;
    -- An owner, category or campaign can change during a bank transfer.
    -- Retain a reviewable receipt without granting the wrong placement.
    update public.directory_checkout_receipts set state = 'review', payment_intent_id = intent,
      updated_at = now() where session_id = receipt.session_id;
    return 'review';
  end if;
  if action = 'prepare' then return 'created'; end if;
  if intent is null then raise exception 'Missing payment intent'; end if;

  if receipt.kind = 'listing_plan' then
    select greatest(now(), max(ends_at)) into term_start from public.directory_listing_plans
      where business_id = receipt.business_id and plan_id = receipt.plan_id and status = 'active'
        and public.directory_contract_mode(stripe_checkout_session_id) = receipt.mode;
    insert into public.directory_listing_plans
      (business_id, owner_profile_id, plan_id, billing_interval, amount_cents, founding,
       scope_category, starts_at, ends_at, stripe_checkout_session_id, stripe_payment_intent_id)
    values (receipt.business_id, receipt.owner_profile_id, receipt.plan_id, receipt.billing_interval,
      receipt.amount_cents, receipt.founding, receipt.scope_category, term_start,
      term_start + case when receipt.billing_interval = 'month' then interval '1 month' else interval '1 year' end,
      receipt.session_id, intent);
  elsif receipt.campaign_id is null then
    insert into public.directory_ad_campaigns
      (business_id, owner_profile_id, status, budget_cents, remaining_budget_cents, cost_per_click_cents,
       scope_city, scope_category, starts_at, ends_at, stripe_checkout_session_id, stripe_payment_intent_id)
    values (receipt.business_id, receipt.owner_profile_id,
      case when amount - receipt.refunded_cents < 300 then 'exhausted' else 'active' end,
      amount, amount - receipt.refunded_cents, 300, receipt.scope_city, receipt.scope_category,
      now(), now() + interval '30 days', receipt.session_id, intent) returning id into receipt.campaign_id;
  else
    update public.directory_ad_campaigns set budget_cents = budget_cents + amount,
      remaining_budget_cents = remaining_budget_cents + amount - receipt.refunded_cents,
      status = case when status = 'paused' then 'paused'
        when remaining_budget_cents + amount - receipt.refunded_cents < cost_per_click_cents then 'exhausted'
        else 'active' end,
      stripe_checkout_session_id = receipt.session_id, stripe_payment_intent_id = intent, updated_at = now()
      where id = receipt.campaign_id;
  end if;
  update public.directory_checkout_receipts set
    state = case when refunded_cents > 0 then 'partial_refund' else 'paid' end,
    payment_intent_id = intent, campaign_id = receipt.campaign_id, applied_at = now(), updated_at = now()
    where session_id = receipt.session_id;
  return 'saved';
end $$;

revoke all on function public.apply_directory_checkout(jsonb) from public, anon, authenticated;
grant execute on function public.apply_directory_checkout(jsonb) to service_role;

-- The event ledger and credit debit share one transaction. Only the server
-- computes the visitor digest and checks the public page and editorial holds.
create or replace function public.record_directory_ad_event(p_event jsonb)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  campaign public.directory_ad_campaigns%rowtype;
  event_kind text := p_event->>'event_type';
  cost integer;
  remaining integer;
begin
  if (event_kind in ('click', 'impression')) is not true
      or nullif(p_event->>'dedupe_key','') is null or nullif(p_event->>'page_path','') is null
    then return 'ignored'; end if;

  -- Acquire the business and campaign locks in the same order as settlement.
  perform from public.businesses b join public.business_categories c on b.category_id = c.id
    where b.id = (p_event->>'business_id')::uuid and b.slug = p_event->>'business_slug'
      and b.owner_profile_id = (p_event->>'owner_profile_id')::uuid and b.status = 'live'
      and b.verification_state in ('claimed','editor_verified')
      and b.city = p_event->>'scope_city' and c.slug = p_event->>'scope_category'
    for share of b;
  if not found then return 'ignored'; end if;

  select * into campaign from public.directory_ad_campaigns
    where id = (p_event->>'campaign_id')::uuid and business_id = (p_event->>'business_id')::uuid
      and owner_profile_id = (p_event->>'owner_profile_id')::uuid
      and scope_city = p_event->>'scope_city' and scope_category = p_event->>'scope_category'
      and public.directory_contract_mode(stripe_checkout_session_id) = p_event->>'mode'
      and status = 'active' and remaining_budget_cents >= cost_per_click_cents
      and starts_at <= now() and ends_at > now()
    for update;
  if not found or campaign.ends_at <= clock_timestamp() then return 'ignored'; end if;

  cost := case when event_kind = 'click' then campaign.cost_per_click_cents else 0 end;
  insert into public.directory_ad_events (business_id,campaign_id,event_type,page_path,dedupe_key,cost_cents)
    values (campaign.business_id,campaign.id,event_kind,p_event->>'page_path',p_event->>'dedupe_key',cost)
    on conflict (dedupe_key) do nothing;
  if not found then return 'duplicate'; end if;
  if cost = 0 then return 'recorded'; end if;

  remaining := campaign.remaining_budget_cents - cost;
  update public.directory_ad_campaigns set
    remaining_budget_cents = remaining, updated_at = now(),
    status = case when remaining < campaign.cost_per_click_cents then 'exhausted' else 'active' end
    where id = campaign.id;
  if not found then raise exception 'Unable to debit campaign'; end if;
  return 'billed';
end $$;
revoke all on function public.record_directory_ad_event(jsonb) from public, anon, authenticated;
grant execute on function public.record_directory_ad_event(jsonb) to service_role;
