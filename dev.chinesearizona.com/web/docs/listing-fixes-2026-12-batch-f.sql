-- Listings batch F (issue #642). Data only. CEO applies after review. Each statement stands alone and can be skipped.
-- Sources per listing in listing-fixes-2026-12-batch-f.md.

begin;

-- 1. Address and phone from each business's own store list or store page. Guarded on the old values.
update public.businesses set address = '1920 W Chandler Blvd, Chandler, AZ 85224', last_updated = now()
where slug = '99-ranch-market-chandler' and address = 'NEC of W Chandler Blvd & N Dobson Rd, Chandler, AZ 85224';

update public.businesses set address = '1900 W Chandler Blvd #23 & 24, Chandler, AZ 85224', phone = '(480) 597-8088', last_updated = now()
where slug = 'meet-fresh-chandler' and address = 'NEC of W Chandler Blvd & N Dobson Rd, Chandler, AZ 85224' and phone is null;

update public.businesses set address = '1880 W Chandler Blvd, Chandler, AZ 85224', phone = '(480) 292-8951', last_updated = now()
where slug = 'teso-life-chandler' and address = 'NEC of W Chandler Blvd & N Dobson Rd, Chandler, AZ 85224' and phone is null;

-- 2. Opening hours. Mayflower: Monday was stored as 00:00 - 00:00 (read as open all day); its site says Monday closed.
-- Golden Gate and Best Hong Kong: from each site's own structured data. Guarded on the old hours.
update public.businesses set hours_json = $lx$[{"label": "Monday", "value": "Closed"}, {"label": "Tuesday, Wednesday, Thursday, Sunday", "value": "11:00 - 21:00"}, {"label": "Friday, Saturday", "value": "11:00 - 21:30"}]$lx$::jsonb, last_updated = now()
where slug = 'mayflower-chinese-cuisine-chandler' and status = 'live' and md5(hours_json::text) = '4f5b1b3c7021903f17cd6f1baa11796c';

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Wednesday, Thursday", "value": "11:30 - 21:00"}, {"label": "Friday, Saturday", "value": "11:30 - 21:30"}, {"label": "Sunday", "value": "12:00 - 21:00"}]$lx$::jsonb, last_updated = now()
where slug = 'golden-gate-chinese-restaurant-mesa' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Wednesday, Thursday", "value": "10:30 - 21:00"}, {"label": "Friday, Saturday", "value": "10:30 - 22:30"}, {"label": "Sunday", "value": "10:30 - 21:30"}]$lx$::jsonb, last_updated = now()
where slug = 'best-hong-kong-dining-mesa' and status = 'live' and hours_json = '[]'::jsonb;

commit;
