-- Rollback for listing-fixes-2026-12-bare-c-small-fixes.sql (issue #617). Writes back the values read on 2026-12-01.

begin;

update public.businesses set gallery = array['https://img1.wsimg.com/isteam/ip/3037d5f4-abb8-4600-a9b4-a92adfcebe2c/blob-456f776.png/:']::text[], last_updated = now()
where slug = 'china-chili-phoenix' and gallery = '{}';

update public.businesses set
  category_id = (select id from public.business_categories where slug = 'dining'),
  services_json = $lx$[{"en": "Located in Dobson Park Plaza Chandler", "zh": "位於錢德勒 Dobson Park Plaza"}, {"en": "Dining and food stop", "zh": "餐飲美食"}]$lx$::jsonb,
  search_aliases = array_remove(search_aliases, 'shopping'),
  last_updated = now()
where slug = 'lee-lee-oriental-supermarket-chandler' and category_id = (select id from public.business_categories where slug = 'shopping');

update public.businesses set
  category_id = (select id from public.business_categories where slug = 'dining'),
  services_json = $lx$[{"en": "Located in Peoria Lee Lee center", "zh": "位於皮奧里亞 Lee Lee 購物中心"}, {"en": "Dining and food stop", "zh": "餐飲美食"}]$lx$::jsonb,
  search_aliases = array_remove(search_aliases, 'shopping'),
  last_updated = now()
where slug = 'lee-lee-oriental-supermarket-peoria' and category_id = (select id from public.business_categories where slug = 'shopping');

update public.businesses set
  category_id = (select id from public.business_categories where slug = 'dining'),
  services_json = $lx$[{"en": "Located in Lee Lee Plaza Tucson", "zh": "位於土桑 Lee Lee Plaza"}, {"en": "Dining and food stop", "zh": "餐飲美食"}]$lx$::jsonb,
  search_aliases = array_remove(search_aliases, 'shopping'),
  last_updated = now()
where slug = 'lee-lee-oriental-supermarket-tucson' and category_id = (select id from public.business_categories where slug = 'shopping');

commit;
