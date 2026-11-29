-- Rollback for listing-expansion-2026-11-batch5a-profession.sql: clears the profession it set.
begin;
update public.businesses set profession = null, last_updated = now()
where profession = 'realtor' and slug in (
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
