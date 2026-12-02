-- Hide public listings that cannot be confirmed at their address (issue #617). Data only. CEO applies after review.
-- Rule (CEO, 2026-12-01): a public listing with no phone and no website that cannot be confirmed at its address from two
-- independent current sources, or one first-party source such as the plaza's own directory, is hidden until confirmed.
-- status 'suppressed' takes a row off the public site but keeps it in the database. The recheck list is in the .md file.
-- Guard: each row must still be live, unclaimed, not sponsored, and still have no phone, website, hours or Chinese text.
-- 33 rows: 17 dining, 8 shopping, 8 beauty-wellness.

-- Mekong Plaza: not in the plaza's own store directory (read entry by entry 2026-12-01): aa-ozzy-bakery-mesa, binh-duong-quan-mesa, deer-garden-signature-mesa, xian-fusing-cafe-mesa, hue-gourmet-mesa, artistic-dragon-jeweler-mesa
-- Dobson Square (1116-1120 S Dobson Rd): directory or aggregator pages only; Saketini's building is for sale as a "former" sushi bar: saketini-mesa, dong-feng-seafood-city-mesa, the-street-mesa, tara-thai-2go-mesa, friggin-jerk-beef-jerky-mesa, jax-and-ko-international-mesa, the-art-gallery-mesa, comfort-foot-and-body-massage-mesa, jina-s-salon-mesa, teazers-hair-salon-mesa
-- Three Fountains Plaza (1316-1350 S Longmore): directory or aggregator pages only; Saigon Jade is listed elsewhere by directories: saigon-jade-mesa, gangnam-bbq-mesa, yz-s-ktv-karaoke-cafe-mesa, jag-s-billiards-mesa, diamond-national-mesa, racing-collectibles-mesa
-- Mesa Main Marketplace / H Mart (1919 W Main St): no current source: da-pan-mesa, snowtime-mesa
-- Peoria Lee Lee center (7521-7575 W Cactus Rd): directory or aggregator pages only: bomboba-peoria, beauty-bar-peoria, nail-supply-peoria, steven-crazy-nails-peoria, ocean-jewelers-peoria, parrot-nation-peoria
-- Chandler Ranch (Chandler Blvd and Dobson Rd): directory or aggregator pages only: boba-and-brew-tea-house-chandler, kisses-nails-chandler
-- Lee Lee Plaza Tucson: directory page only: 9-spa-tucson

begin;

update public.businesses set status = 'suppressed', last_updated = now()
where status = 'live' and owner_profile_id is null and coalesce(sponsored, false) = false
  and coalesce(phone, '') = '' and coalesce(website, '') = '' and hours_json = '[]'::jsonb
  and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = ''
  and slug in (
  'aa-ozzy-bakery-mesa', 'binh-duong-quan-mesa', 'deer-garden-signature-mesa', 'xian-fusing-cafe-mesa',
  'hue-gourmet-mesa', 'artistic-dragon-jeweler-mesa', 'saketini-mesa', 'dong-feng-seafood-city-mesa',
  'the-street-mesa', 'tara-thai-2go-mesa', 'friggin-jerk-beef-jerky-mesa', 'jax-and-ko-international-mesa',
  'the-art-gallery-mesa', 'comfort-foot-and-body-massage-mesa', 'jina-s-salon-mesa', 'teazers-hair-salon-mesa',
  'saigon-jade-mesa', 'gangnam-bbq-mesa', 'yz-s-ktv-karaoke-cafe-mesa', 'jag-s-billiards-mesa',
  'diamond-national-mesa', 'racing-collectibles-mesa', 'da-pan-mesa', 'snowtime-mesa',
  'bomboba-peoria', 'beauty-bar-peoria', 'nail-supply-peoria', 'steven-crazy-nails-peoria',
  'ocean-jewelers-peoria', 'parrot-nation-peoria', 'boba-and-brew-tea-house-chandler', 'kisses-nails-chandler',
  '9-spa-tucson');

commit;
