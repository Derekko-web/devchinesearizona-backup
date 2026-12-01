-- Hide listings that are not open at the listed address (issue #605). Data only. CEO applies after review.
-- status 'suppressed' takes a row off the public site (no page, not in lists, search or sitemap) but keeps it in the database.
-- hong-kong-cafe-mesa, udon-shin-mesa: not open yet (Mekong Plaza directory: "Coming soon!!"). Hidden until they open.
-- korea-mart-mesa: closed (Phoenix New Times, April 30, 2021, with the owner's comments to The Arizona Republic).
-- hungs-hair-design-mesa: duplicate of hung-s-hair-design-by-victor-mesa (same salon in Mekong Plaza).
-- nagasaki-grill-toh-zan-mesa: closed at the listed address in 2019 and reopened elsewhere (Mouth by Southwest).

begin;

update public.businesses set status = 'suppressed', last_updated = now()
where status = 'live' and owner_profile_id is null and coalesce(sponsored, false) = false and slug in (
  'hong-kong-cafe-mesa', 'udon-shin-mesa', 'korea-mart-mesa', 'hungs-hair-design-mesa', 'nagasaki-grill-toh-zan-mesa');

commit;
