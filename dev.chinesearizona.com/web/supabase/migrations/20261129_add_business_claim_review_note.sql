-- Why a claim was decided (#537). The instant-approval rule writes
-- "auto: Google-verified email matches the listing email" here, so /admin can
-- list automatic approvals and staff can undo them.

alter table public.business_claims
  add column if not exists review_note text,
  add column if not exists reviewed_at timestamptz;

alter table public.business_claims
  drop constraint if exists business_claims_review_note_length_check,
  add constraint business_claims_review_note_length_check check (
    review_note is null or char_length(review_note) <= 300
  );

create index if not exists business_claims_reviewed_at_idx
  on public.business_claims (reviewed_at desc)
  where review_note is not null;
