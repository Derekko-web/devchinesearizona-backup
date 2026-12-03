-- Rollback for listing-fixes-2026-12-batch-e-leftovers.sql (issue #639). Writes back the values read on 2026-12-03.

begin;

update public.businesses set
  name_en = $lx$Teso Life$lx$,
  website = $lx$https://www.tesolife.com/en/$lx$,
  short_description_en = $lx$Shopping and retail listing inside Chandler Ranch in Chandler.$lx$,
  short_description_zh_tw = null,
  description_en = $lx$Teso Life is listed within Chandler Ranch in Chandler. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.$lx$,
  description_zh_tw = null,
  search_aliases = array(select x from unnest(search_aliases) x where not (x = any(array['TESO', '特搜']::text[]))),
  last_updated = now()
where slug = 'teso-life-chandler' and md5(description_en) = '04c81bc17c09bee9b5d262be37e139f6';

update public.businesses set search_aliases = array['Yu Tian Xia Hot Pot', 'Mesa', 'dining', 'azhotpot.com', 'English', 'Chinese']::text[], last_updated = now()
where slug = 'yu-tian-xia-hot-pot-mesa' and search_aliases = array['Yu Tian Xia Hot Pot', 'Mesa', 'dining', 'English', 'Chinese']::text[];

commit;
