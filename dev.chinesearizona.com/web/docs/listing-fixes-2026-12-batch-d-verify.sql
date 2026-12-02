-- Verify batch D after applying listing-fixes-2026-12-batch-d.sql (issue #632). Read-only.
-- Expected result: one row: listings = 5, listings_match = 5, mismatched = '' (empty).
with checks(slug, ok) as (
  select slug, search_aliases @> array['accounting', '會計', 'bookkeeping', '記帳']::text[] from public.businesses where slug = 'wong-insurance-agency-mesa'
  union all
  select slug, search_aliases @> array['test prep', '補習']::text[] from public.businesses where slug = 'az-hope-chinese-school-chandler'
  union all
  select slug, md5(short_description_en) = 'ca0eabe900353f890724f61cd4d322f8' and md5(short_description_zh_tw) = 'fdcc34e4a74bb4a5223a561f6384caf9' and md5(description_en) = '83865f31af7601e43a49ad629cd5118b' and md5(description_zh_tw) = '6ba381655a803256503f1f77d60593f5' from public.businesses where slug = 'ehotpot-tucson'
  union all
  select slug, category_id = (select id from public.business_categories where slug = 'shopping') and md5(services_json::text) = '01fe0e6d9022a6ba8d50e1bf5645ced5' and search_aliases @> array['shopping']::text[] from public.businesses where slug = '99-ranch-market-chandler'
  union all
  select slug, category_id = (select id from public.business_categories where slug = 'shopping') and md5(services_json::text) = 'dbd0bfdd554ca32d47320be18953734b' and search_aliases @> array['shopping']::text[] from public.businesses where slug = 'mekong-supermarket-mesa'
)
select count(*) as listings, count(*) filter (where ok) as listings_match,
       coalesce(string_agg(slug, ', ') filter (where not ok), '') as mismatched
from checks;
