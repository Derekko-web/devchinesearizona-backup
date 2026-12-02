-- Verify batch C after applying hide, hide-medical and small-fixes (issue #617). Read-only.
-- Expected result: one row: hidden = 33, hidden_medical = 3, fixed = 4, fixed_match = 4, mismatched = '' (empty).
-- If the medical file is skipped, hidden_medical = 0 and everything else is the same.
with fixes(slug, ok) as (
  select slug, gallery = '{}' and md5(hero_image) = '402b76e98d2b3c1bc693f163d6581736' from public.businesses where slug = 'china-chili-phoenix'
  union all select slug, category_id = (select id from public.business_categories where slug = 'shopping') and md5(services_json::text) = '891efd59aef04ee025f063118d6fd3bf' and search_aliases @> array['shopping']::text[] from public.businesses where slug = 'lee-lee-oriental-supermarket-chandler'
  union all select slug, category_id = (select id from public.business_categories where slug = 'shopping') and md5(services_json::text) = '7a7d99e5e19d8a3f3921fa705898f3b3' and search_aliases @> array['shopping']::text[] from public.businesses where slug = 'lee-lee-oriental-supermarket-peoria'
  union all select slug, category_id = (select id from public.business_categories where slug = 'shopping') and md5(services_json::text) = '1b0d7e9a6b07b4c9fcc6a9b8795f09c1' and search_aliases @> array['shopping']::text[] from public.businesses where slug = 'lee-lee-oriental-supermarket-tucson'
)
select
  (select count(*) from public.businesses where status = 'suppressed' and slug in (
  'aa-ozzy-bakery-mesa', 'binh-duong-quan-mesa', 'deer-garden-signature-mesa', 'xian-fusing-cafe-mesa',
  'hue-gourmet-mesa', 'artistic-dragon-jeweler-mesa', 'saketini-mesa', 'dong-feng-seafood-city-mesa',
  'the-street-mesa', 'tara-thai-2go-mesa', 'friggin-jerk-beef-jerky-mesa', 'jax-and-ko-international-mesa',
  'the-art-gallery-mesa', 'comfort-foot-and-body-massage-mesa', 'jina-s-salon-mesa', 'teazers-hair-salon-mesa',
  'saigon-jade-mesa', 'gangnam-bbq-mesa', 'yz-s-ktv-karaoke-cafe-mesa', 'jag-s-billiards-mesa',
  'diamond-national-mesa', 'racing-collectibles-mesa', 'da-pan-mesa', 'snowtime-mesa',
  'bomboba-peoria', 'beauty-bar-peoria', 'nail-supply-peoria', 'steven-crazy-nails-peoria',
  'ocean-jewelers-peoria', 'parrot-nation-peoria', 'boba-and-brew-tea-house-chandler', 'kisses-nails-chandler',
  '9-spa-tucson')) as hidden,
  (select count(*) from public.businesses where status = 'suppressed' and slug in (
  'beijing-acupuncture-and-health-center-mesa', 'hi-tech-dentistry-mesa', 'yjp-spine-center-mesa')) as hidden_medical,
  (select count(*) from fixes) as fixed,
  (select count(*) from fixes where ok) as fixed_match,
  (select coalesce(string_agg(slug, ', '), '') from fixes where not ok) as mismatched;
