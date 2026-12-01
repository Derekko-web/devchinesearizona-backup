-- Rollback for listing-fixes-2026-12-bare-b-hide.sql (issue #605).

begin;

update public.businesses set status = 'live', last_updated = now()
where status = 'suppressed' and slug in (
  'hong-kong-cafe-mesa', 'udon-shin-mesa', 'korea-mart-mesa', 'hungs-hair-design-mesa', 'nagasaki-grill-toh-zan-mesa');

commit;
