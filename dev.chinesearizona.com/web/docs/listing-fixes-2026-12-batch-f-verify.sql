-- Verify batch F after applying listing-fixes-2026-12-batch-f.sql (issue #642). Read-only.
-- Expected result: one row: listings = 6, listings_match = 6, mismatched = '' (empty).
with checks(slug, ok) as (
  select slug, address = '1920 W Chandler Blvd, Chandler, AZ 85224' and phone = '+1-928-938-8899' from public.businesses where slug = '99-ranch-market-chandler'
  union all
  select slug, address = '1900 W Chandler Blvd #23 & 24, Chandler, AZ 85224' and phone = '(480) 597-8088' from public.businesses where slug = 'meet-fresh-chandler'
  union all
  select slug, address = '1880 W Chandler Blvd, Chandler, AZ 85224' and phone = '(480) 292-8951' from public.businesses where slug = 'teso-life-chandler'
  union all
  select slug, md5(hours_json::text) = '3efd47741cff59daabe2c31b3b07ad5d' from public.businesses where slug = 'mayflower-chinese-cuisine-chandler'
  union all
  select slug, md5(hours_json::text) = 'f5e66dec35f84b8ad2b09e4bb707c894' from public.businesses where slug = 'golden-gate-chinese-restaurant-mesa'
  union all
  select slug, md5(hours_json::text) = '6d76c6db913b9a8163e9804d9b7f3972' from public.businesses where slug = 'best-hong-kong-dining-mesa'
)
select count(*) as listings, count(*) filter (where ok) as listings_match,
       coalesce(string_agg(slug, ', ') filter (where not ok), '') as mismatched
from checks;
