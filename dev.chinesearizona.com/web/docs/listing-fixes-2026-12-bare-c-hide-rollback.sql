-- Rollback for listing-fixes-2026-12-bare-c-hide.sql (issue #617). Puts the 33 rows back on the public site.

begin;

update public.businesses set status = 'live', last_updated = now()
where status = 'suppressed' and slug in (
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
