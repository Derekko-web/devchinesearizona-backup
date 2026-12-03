-- Verify batch E after applying listing-fixes-2026-12-batch-e-hours.sql and listing-fixes-2026-12-batch-e-leftovers.sql (issue #639). Read-only.
-- Expected result: one row: listings = 17, listings_match = 17, mismatched = '' (empty).
-- If you skip a file, its listings show up in mismatched.
with expected(slug, hours_md5) as (values
  ('autumn-court-chinese-restaurant-phoenix', '203acdfcec35792b59fdc6a5127c0454'),
  ('jun-dynasty-tucson', '4ac95b8f0133afa1ea8f9fcb0546e5c9'),
  ('taiwan-mama-deer-valley-phoenix', 'e405ca85ac0ea36c2c0a6b286789dbdf'),
  ('85-degrees-chandler', '6d6bb7eec00d5ab7d9c5862ad5a62775'),
  ('85c-bakery-cafe-arrowhead-glendale', '04b3766b251ccdcedf0eb11c2d3f91bc'),
  ('old-town-taste-tempe', 'fd304d7127c54a9496c889c483c88743'),
  ('original-cuisine-mesa', '59aa0dbf76e0627efb15b7452d852bc6'),
  ('tofu-king-late-night-phoenix', '21cf916f176b1094e21af66cb4be46ee'),
  ('singing-pandas-asian-restaurant-bar-chandler', '847c88a87867bbd1081d3dd9ccff1918'),
  ('ehotpot-tucson', 'e380b82da1f6eed501243478e9b77970'),
  ('cactiflower-phoenix', 'fb80fcc4b96fb6d78ac12510f974c822'),
  ('dragon-flame-chinese-grill-tempe', '7bd3d7f27449dd55330d273c6ce717e3'),
  ('asian-cafe-express-mesa', 'dc238d42f4c5c5c8f7a4d52b687cef8e'),
  ('new-asia-chinese-restaurant-tucson', '74b2034ad1a59c69a1b4a40f0f704825'),
  ('chinese-combo-thai-tucson', '4b4ec57e58c2b78c4ac863b033bd3d7f')
), checks(slug, ok) as (
  select e.slug, md5(b.hours_json::text) = e.hours_md5 from expected e join public.businesses b on b.slug = e.slug
  union all
  select slug, name_en = 'TESO Life' and website = 'https://www.teso-group.com/en/locations' and md5(short_description_en) = '7c101d0b7ee24d7b3d65db7d1a45ad3b' and md5(short_description_zh_tw) = '8f273a0a056f317b45673a9c21006848' and md5(description_en) = '04c81bc17c09bee9b5d262be37e139f6' and md5(description_zh_tw) = '3850730d33491b5cf8f242a76c8ce69c' and search_aliases @> array['TESO', '特搜']::text[] from public.businesses where slug = 'teso-life-chandler'
  union all
  select slug, not ('azhotpot.com' = any(search_aliases)) from public.businesses where slug = 'yu-tian-xia-hot-pot-mesa'
)
select count(*) as listings, count(*) filter (where ok) as listings_match,
       coalesce(string_agg(slug, ', ') filter (where not ok), '') as mismatched
from checks;
