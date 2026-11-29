-- Rollback for listing expansion batch 5a: removes only the rows this batch inserted.
-- Guarded so a row that has since been claimed by its owner is left alone.
delete from public.businesses
where slug in (
  'dr-win-realty-phoenix',
  'ping-wei-dr-win-realty-phoenix',
  'zongfu-li-dr-win-realty-phoenix',
  'chengying-mahathongdy-dr-win-realty-phoenix',
  'coco-xu-dr-win-realty-phoenix',
  'ming-trang-dr-win-realty-phoenix',
  'yan-gonzales-dr-win-realty-phoenix',
  'swee-ng-realtor-gilbert'
)
  and owner_profile_id is null;
