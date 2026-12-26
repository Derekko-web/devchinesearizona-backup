-- Read-only production transfer check. Return one boolean without any identifiers.
-- Run only after the operator has stopped writes and reconciled provider events.
with settled as (
  select * from public.directory_checkout_receipts
  where state in ('paid','partial_refund','refunded')
), ad_totals as (
  select campaign_id, sum(amount_cents) funded, sum(refunded_cents) refunded
  from settled where kind = 'directory_ad' and applied_at is not null group by 1
), costs as (
  select campaign_id, sum(cost_cents) spent from public.directory_ad_events group by 1
)
select not (
  exists (
    select from public.directory_checkout_receipts r
    left join public.businesses b on b.id = r.business_id
    left join public.profiles p on p.id = r.owner_profile_id
    where b.id is null or p.id is null or r.mode <> 'live' or not starts_with(r.session_id,'cs_live_')
      or r.state in ('created','pending','review')
      or (r.state in ('failed','cancelled') and (r.applied_at is not null or r.refunded_cents <> 0))
      or (r.state in ('paid','partial_refund','refunded') and (
        coalesce(r.payment_intent_id,'') not like 'pi\_%' or r.applied_at is null
        or (r.state='paid' and r.refunded_cents <> 0)
        or (r.state='partial_refund' and (r.refunded_cents <= 0 or r.refunded_cents >= r.amount_cents))
        or (r.state='refunded' and r.refunded_cents <> r.amount_cents)
      ))
  ) or exists (
    select from public.directory_listing_plans p
    full join (select * from settled where kind='listing_plan') r on p.stripe_checkout_session_id=r.session_id
    where p.id is null or r.session_id is null
      or row(p.business_id,p.owner_profile_id,p.amount_cents,p.plan_id,p.billing_interval,p.founding,
             p.scope_category,p.stripe_payment_intent_id)
         is distinct from row(r.business_id,r.owner_profile_id,r.amount_cents,r.plan_id,r.billing_interval,
             r.founding,r.scope_category,r.payment_intent_id)
      or (r.state='refunded' and p.status <> 'cancelled')
  ) or exists (
    select from settled r left join public.directory_ad_campaigns c on c.id=r.campaign_id
    where r.kind='directory_ad' and (c.id is null or
      row(c.business_id,c.owner_profile_id,c.scope_category,c.scope_city)
      is distinct from row(r.business_id,r.owner_profile_id,r.scope_category,r.scope_city))
  ) or exists (
    select from public.directory_ad_campaigns c
    left join settled r on r.session_id=c.stripe_checkout_session_id
    left join ad_totals a on a.campaign_id=c.id
    left join costs t on t.campaign_id=c.id
    where r.campaign_id is distinct from c.id or r.kind is distinct from 'directory_ad'
      or c.stripe_payment_intent_id is distinct from r.payment_intent_id
      or c.status='pending_payment' or c.budget_cents is distinct from a.funded
      or coalesce(t.spent,0) > a.funded or c.cost_per_click_cents <= 0
      or (a.funded = a.refunded and c.status <> 'cancelled')
      or (c.status = 'active' and c.remaining_budget_cents < c.cost_per_click_cents)
      or c.remaining_budget_cents is distinct from greatest(0, a.funded - a.refunded - coalesce(t.spent,0))
  ) or exists (
    select from public.directory_ad_events e left join public.directory_ad_campaigns c on c.id=e.campaign_id
    where e.business_id is distinct from c.business_id or e.cost_cents is null or e.cost_cents < 0
      or (e.event_type='impression' and e.cost_cents <> 0)
      or (e.event_type='click' and e.cost_cents <> c.cost_per_click_cents)
  )
);
