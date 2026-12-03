-- Rollback for listing-fixes-2026-12-batch-f.sql (issue #642). Writes back the values read on 2026-12-03.

begin;

update public.businesses set address = 'NEC of W Chandler Blvd & N Dobson Rd, Chandler, AZ 85224', last_updated = now()
where slug = '99-ranch-market-chandler' and address = '1920 W Chandler Blvd, Chandler, AZ 85224';

update public.businesses set address = 'NEC of W Chandler Blvd & N Dobson Rd, Chandler, AZ 85224', phone = null, last_updated = now()
where slug = 'meet-fresh-chandler' and address = '1900 W Chandler Blvd #23 & 24, Chandler, AZ 85224' and phone = '(480) 597-8088';

update public.businesses set address = 'NEC of W Chandler Blvd & N Dobson Rd, Chandler, AZ 85224', phone = null, last_updated = now()
where slug = 'teso-life-chandler' and address = '1880 W Chandler Blvd, Chandler, AZ 85224' and phone = '(480) 292-8951';

update public.businesses set hours_json = $lx$[{"label": "Monday", "value": "00:00 - 00:00"}, {"label": "Tuesday, Wednesday, Thursday, Sunday", "value": "11:00 - 21:00"}, {"label": "Friday, Saturday", "value": "11:00 - 21:30"}]$lx$::jsonb, last_updated = now()
where slug = 'mayflower-chinese-cuisine-chandler' and md5(hours_json::text) = '3efd47741cff59daabe2c31b3b07ad5d';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'golden-gate-chinese-restaurant-mesa' and md5(hours_json::text) = 'f5e66dec35f84b8ad2b09e4bb707c894';

update public.businesses set hours_json = '[]'::jsonb, last_updated = now()
where slug = 'best-hong-kong-dining-mesa' and md5(hours_json::text) = '6d76c6db913b9a8163e9804d9b7f3972';

commit;
