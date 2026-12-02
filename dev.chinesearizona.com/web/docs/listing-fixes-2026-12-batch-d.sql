-- Listings batch D (issue #632). Data only. CEO applies after review. Each statement stands alone and can be skipped.

begin;

-- 1. Search aliases needed since #625 (a profession word no longer matches a description-only mention).
-- Wong Insurance Agency: its listing says it also offers accounting and bookkeeping (Mekong Plaza directory).
-- AZ Hope Chinese School: its description lists math and test-prep courses (the school's own website).
update public.businesses set search_aliases = coalesce(search_aliases, '{}') || array(select x from unnest(array['accounting', '會計', 'bookkeeping', '記帳']::text[]) x where not (x = any(coalesce(search_aliases, '{}')))), last_updated = now()
where slug = 'wong-insurance-agency-mesa';

update public.businesses set search_aliases = coalesce(search_aliases, '{}') || array(select x from unnest(array['test prep', '補習']::text[]) x where not (x = any(coalesce(search_aliases, '{}')))), last_updated = now()
where slug = 'az-hope-chinese-school-chandler';

-- 2. eHotPot (Tucson): Chinese and English descriptions from its own website. No Chinese name: none found on its pages.
-- Guarded on the old English description and on the Chinese fields still being empty.
update public.businesses set
  short_description_en = $lx$Tucson restaurant serving Chinese and Taiwanese hot pot, noodle soups, Taiwanese street food and shaved ice desserts.$lx$,
  short_description_zh_tw = $lx$土桑（Tucson）的中式及台式火鍋餐廳，另有湯麵、台灣小吃及刨冰甜點。$lx$,
  description_en = $lx$eHotPot is a Chinese and Taiwanese hot pot restaurant at 243 E Speedway Blvd, Suite 141, in Tucson. Hot pot broths include spicy mala, seafood and curry, and the menu also has appetizers, noodle soups, rice dishes, Taiwanese street food, shaved ice desserts and specialty drinks. Details from eHotPot's own website, checked December 2026.$lx$,
  description_zh_tw = $lx$eHotPot 是位於土桑（Tucson）243 E Speedway Blvd, Suite 141 的中式及台式火鍋餐廳，鍋底有麻辣、海鮮及咖哩等口味，菜單另有開胃小菜、湯麵、飯類、台灣小吃、刨冰甜點及特色飲品。資料依據 eHotPot 官方網站，2026 年 12 月查核。$lx$,
  last_updated = now()
where slug = 'ehotpot-tucson' and md5(description_en) = '04c40f45366016dc31976af3daedcf4f'
  and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = '';

-- 3. Supermarkets from Dining to Shopping, the same way as Lee Lee in #617: category, the Dining tag becomes
-- 'Shopping and retail stop / 購物零售', and 'shopping' is added to search aliases. Guarded on the old category and tags.
update public.businesses set
  category_id = (select id from public.business_categories where slug = 'shopping'),
  services_json = $lx$[{"en": "Located in Chandler Ranch", "zh": "位於 Chandler Ranch"}, {"en": "Shopping and retail stop", "zh": "購物零售"}]$lx$::jsonb,
  search_aliases = coalesce(search_aliases, '{}') || array(select x from unnest(array['shopping']::text[]) x where not (x = any(coalesce(search_aliases, '{}')))),
  last_updated = now()
where slug = '99-ranch-market-chandler' and category_id = (select id from public.business_categories where slug = 'dining')
  and services_json = $lx$[{"en": "Located in Chandler Ranch", "zh": "位於 Chandler Ranch"}, {"en": "Dining and food stop", "zh": "餐飲美食"}]$lx$::jsonb;

update public.businesses set
  category_id = (select id from public.business_categories where slug = 'shopping'),
  services_json = $lx$[{"en": "Located in Mekong Plaza", "zh": "位於 Mekong Plaza"}, {"en": "Shopping and retail stop", "zh": "購物零售"}]$lx$::jsonb,
  search_aliases = coalesce(search_aliases, '{}') || array(select x from unnest(array['shopping']::text[]) x where not (x = any(coalesce(search_aliases, '{}')))),
  last_updated = now()
where slug = 'mekong-supermarket-mesa' and category_id = (select id from public.business_categories where slug = 'dining')
  and services_json = $lx$[{"en": "Located in Mekong Plaza", "zh": "位於 Mekong Plaza"}, {"en": "Dining and food stop", "zh": "餐飲美食"}]$lx$::jsonb;

commit;
