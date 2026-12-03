-- Rollback for listing-fixes-2026-12-batch-e-hours.sql (issue #639). Clears only hours this batch wrote.

begin;

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'autumn-court-chinese-restaurant-phoenix' and md5(hours_json::text) = '203acdfcec35792b59fdc6a5127c0454';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'jun-dynasty-tucson' and md5(hours_json::text) = '4ac95b8f0133afa1ea8f9fcb0546e5c9';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'taiwan-mama-deer-valley-phoenix' and md5(hours_json::text) = 'e405ca85ac0ea36c2c0a6b286789dbdf';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = '85-degrees-chandler' and md5(hours_json::text) = '6d6bb7eec00d5ab7d9c5862ad5a62775';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = '85c-bakery-cafe-arrowhead-glendale' and md5(hours_json::text) = '04b3766b251ccdcedf0eb11c2d3f91bc';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'old-town-taste-tempe' and md5(hours_json::text) = 'fd304d7127c54a9496c889c483c88743';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'original-cuisine-mesa' and md5(hours_json::text) = '59aa0dbf76e0627efb15b7452d852bc6';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'tofu-king-late-night-phoenix' and md5(hours_json::text) = '21cf916f176b1094e21af66cb4be46ee';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'singing-pandas-asian-restaurant-bar-chandler' and md5(hours_json::text) = '847c88a87867bbd1081d3dd9ccff1918';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'ehotpot-tucson' and md5(hours_json::text) = 'e380b82da1f6eed501243478e9b77970';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'cactiflower-phoenix' and md5(hours_json::text) = 'fb80fcc4b96fb6d78ac12510f974c822';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'dragon-flame-chinese-grill-tempe' and md5(hours_json::text) = '7bd3d7f27449dd55330d273c6ce717e3';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'asian-cafe-express-mesa' and md5(hours_json::text) = 'dc238d42f4c5c5c8f7a4d52b687cef8e';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'new-asia-chinese-restaurant-tucson' and md5(hours_json::text) = '74b2034ad1a59c69a1b4a40f0f704825';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'chinese-combo-thai-tucson' and md5(hours_json::text) = '4b4ec57e58c2b78c4ac863b033bd3d7f';

commit;
