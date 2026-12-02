-- Small fixes (issue #617). Data only. CEO applies after review. Each statement stands alone and can be skipped.

begin;

-- China Chili: the gallery's only entry is the hero picture's address with '/:' added, which returns 404.
-- The hero picture itself (same address without '/:') loads, so it stays. Gallery becomes empty.
update public.businesses set gallery = '{}', last_updated = now()
where slug = 'china-chili-phoenix' and gallery = array['https://img1.wsimg.com/isteam/ip/3037d5f4-abb8-4600-a9b4-a92adfcebe2c/blob-456f776.png/:']::text[];

-- Lee Lee International Supermarkets: three stores move from Dining to Shopping (there is no grocery category).
-- The 'Dining and food stop / 餐飲美食' tag becomes 'Shopping and retail stop / 購物零售', the tag Shopping listings use,
-- and 'shopping' is added to search aliases. Guarded on the row still being in Dining with the old tags.
update public.businesses set
  category_id = (select id from public.business_categories where slug = 'shopping'),
  services_json = $lx$[{"en": "Located in Dobson Park Plaza Chandler", "zh": "位於錢德勒 Dobson Park Plaza"}, {"en": "Shopping and retail stop", "zh": "購物零售"}]$lx$::jsonb,
  search_aliases = coalesce(search_aliases, '{}') || array(select x from unnest(array['shopping']::text[]) x where not (x = any(coalesce(search_aliases, '{}')))),
  last_updated = now()
where slug = 'lee-lee-oriental-supermarket-chandler' and category_id = (select id from public.business_categories where slug = 'dining')
  and services_json = $lx$[{"en": "Located in Dobson Park Plaza Chandler", "zh": "位於錢德勒 Dobson Park Plaza"}, {"en": "Dining and food stop", "zh": "餐飲美食"}]$lx$::jsonb;

update public.businesses set
  category_id = (select id from public.business_categories where slug = 'shopping'),
  services_json = $lx$[{"en": "Located in Peoria Lee Lee center", "zh": "位於皮奧里亞 Lee Lee 購物中心"}, {"en": "Shopping and retail stop", "zh": "購物零售"}]$lx$::jsonb,
  search_aliases = coalesce(search_aliases, '{}') || array(select x from unnest(array['shopping']::text[]) x where not (x = any(coalesce(search_aliases, '{}')))),
  last_updated = now()
where slug = 'lee-lee-oriental-supermarket-peoria' and category_id = (select id from public.business_categories where slug = 'dining')
  and services_json = $lx$[{"en": "Located in Peoria Lee Lee center", "zh": "位於皮奧里亞 Lee Lee 購物中心"}, {"en": "Dining and food stop", "zh": "餐飲美食"}]$lx$::jsonb;

update public.businesses set
  category_id = (select id from public.business_categories where slug = 'shopping'),
  services_json = $lx$[{"en": "Located in Lee Lee Plaza Tucson", "zh": "位於土桑 Lee Lee Plaza"}, {"en": "Shopping and retail stop", "zh": "購物零售"}]$lx$::jsonb,
  search_aliases = coalesce(search_aliases, '{}') || array(select x from unnest(array['shopping']::text[]) x where not (x = any(coalesce(search_aliases, '{}')))),
  last_updated = now()
where slug = 'lee-lee-oriental-supermarket-tucson' and category_id = (select id from public.business_categories where slug = 'dining')
  and services_json = $lx$[{"en": "Located in Lee Lee Plaza Tucson", "zh": "位於土桑 Lee Lee Plaza"}, {"en": "Dining and food stop", "zh": "餐飲美食"}]$lx$::jsonb;

commit;
