-- Rollback for listing-fixes-2026-12-batch-d.sql (issue #632). Writes back the values read on 2026-12-01.

begin;

update public.businesses set search_aliases = array(select x from unnest(search_aliases) x where not (x = any(array['accounting', '會計', 'bookkeeping', '記帳']::text[]))), last_updated = now()
where slug = 'wong-insurance-agency-mesa';

update public.businesses set search_aliases = array(select x from unnest(search_aliases) x where not (x = any(array['test prep', '補習']::text[]))), last_updated = now()
where slug = 'az-hope-chinese-school-chandler';

update public.businesses set
  short_description_en = $lx$Tucson restaurant specializing in Chinese and Taiwanese hot pot, noodle soups, and street-food favorites.$lx$,
  short_description_zh_tw = null,
  description_en = $lx$eHotPot is a Tucson restaurant focused on Chinese and Taiwanese hot pot, noodle soups, appetizers, desserts, and specialty drinks.$lx$,
  description_zh_tw = null,
  last_updated = now()
where slug = 'ehotpot-tucson' and md5(description_en) = '83865f31af7601e43a49ad629cd5118b';

update public.businesses set
  category_id = (select id from public.business_categories where slug = 'dining'),
  services_json = $lx$[{"en": "Located in Chandler Ranch", "zh": "位於 Chandler Ranch"}, {"en": "Dining and food stop", "zh": "餐飲美食"}]$lx$::jsonb,
  search_aliases = array_remove(search_aliases, 'shopping'),
  last_updated = now()
where slug = '99-ranch-market-chandler' and category_id = (select id from public.business_categories where slug = 'shopping');

update public.businesses set
  category_id = (select id from public.business_categories where slug = 'dining'),
  services_json = $lx$[{"en": "Located in Mekong Plaza", "zh": "位於 Mekong Plaza"}, {"en": "Dining and food stop", "zh": "餐飲美食"}]$lx$::jsonb,
  search_aliases = array_remove(search_aliases, 'shopping'),
  last_updated = now()
where slug = 'mekong-supermarket-mesa' and category_id = (select id from public.business_categories where slug = 'shopping');

commit;
