-- APPLY AFTER THE PROFESSION MIGRATION (Growth adds businesses.profession, text, nullable).
-- Batch 5a (issue #534): sets profession for the 8 batch 5a listings. Run only after listing-expansion-2026-11-batch5a.sql
-- has been applied and the profession column exists. Guarded: only fills an empty profession.
-- Evidence: every row is a licensed real estate brokerage or agent per the brokerage's team page or the agent's own site
-- (see listing-expansion-2026-11-professions.md).
begin;
update public.businesses set profession = 'realtor', last_updated = now()
where (profession is null or profession = '') and slug in (
  'dr-win-realty-phoenix',
  'ping-wei-dr-win-realty-phoenix',
  'zongfu-li-dr-win-realty-phoenix',
  'chengying-mahathongdy-dr-win-realty-phoenix',
  'coco-xu-dr-win-realty-phoenix',
  'ming-trang-dr-win-realty-phoenix',
  'yan-gonzales-dr-win-realty-phoenix',
  'swee-ng-realtor-gilbert'
);
commit;
