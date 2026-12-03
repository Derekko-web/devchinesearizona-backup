-- Listings batch E (issue #639). Data only. CEO applies after review. Each statement stands alone and can be skipped.
-- Opening hours from each business's own website or ordering page (sources in listing-fixes-2026-12-batch-e.md).
-- Each update only touches a live listing that still has no hours.

begin;

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday", "value": "09:00 - 00:00"}]$lx$::jsonb, last_updated = now()
where slug = 'autumn-court-chinese-restaurant-phoenix' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday", "value": "11:00 - 21:00"}]$lx$::jsonb, last_updated = now()
where slug = 'jun-dynasty-tucson' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday", "value": "Closed"}, {"label": "Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday", "value": "11:00 - 21:00"}]$lx$::jsonb, last_updated = now()
where slug = 'taiwan-mama-deer-valley-phoenix' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday", "value": "08:00 - 21:00"}]$lx$::jsonb, last_updated = now()
where slug = '85-degrees-chandler' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday", "value": "08:00 - 20:00"}]$lx$::jsonb, last_updated = now()
where slug = '85c-bakery-cafe-arrowhead-glendale' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday", "value": "11:30 - 15:00"}, {"label": "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday", "value": "17:00 - 21:30"}, {"label": "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday", "value": "22:00 - 00:30"}, {"label": "Sunday", "value": "11:30 - 15:00"}, {"label": "Sunday", "value": "17:00 - 21:00"}]$lx$::jsonb, last_updated = now()
where slug = 'old-town-taste-tempe' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday", "value": "11:30 - 00:30"}]$lx$::jsonb, last_updated = now()
where slug = 'original-cuisine-mesa' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday", "value": "11:30 - 21:00"}]$lx$::jsonb, last_updated = now()
where slug = 'tofu-king-late-night-phoenix' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Tuesday, Wednesday, Thursday", "value": "11:00 - 20:30"}, {"label": "Friday", "value": "11:00 - 21:00"}, {"label": "Saturday", "value": "11:30 - 21:00"}, {"label": "Sunday", "value": "11:30 - 20:30"}]$lx$::jsonb, last_updated = now()
where slug = 'singing-pandas-asian-restaurant-bar-chandler' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday", "value": "Closed"}, {"label": "Tuesday, Wednesday, Thursday, Friday", "value": "11:30 - 20:30"}, {"label": "Saturday, Sunday", "value": "12:00 - 20:30"}]$lx$::jsonb, last_updated = now()
where slug = 'ehotpot-tucson' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Sunday", "value": "Closed"}, {"label": "Tuesday, Wednesday, Thursday, Friday, Saturday", "value": "12:00 - 20:00"}]$lx$::jsonb, last_updated = now()
where slug = 'cactiflower-phoenix' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Wednesday, Thursday, Friday, Saturday", "value": "11:00 - 02:00"}, {"label": "Sunday", "value": "11:00 - 23:00"}]$lx$::jsonb, last_updated = now()
where slug = 'dragon-flame-chinese-grill-tempe' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Wednesday, Thursday, Friday, Saturday", "value": "11:00 - 21:00"}, {"label": "Tuesday", "value": "Closed"}, {"label": "Sunday", "value": "11:00 - 20:30"}]$lx$::jsonb, last_updated = now()
where slug = 'asian-cafe-express-mesa' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Wednesday, Thursday, Friday", "value": "11:00 - 20:30"}, {"label": "Saturday", "value": "12:00 - 20:30"}, {"label": "Sunday", "value": "15:00 - 20:30"}]$lx$::jsonb, last_updated = now()
where slug = 'new-asia-chinese-restaurant-tucson' and status = 'live' and hours_json = '[]'::jsonb;

update public.businesses set hours_json = $lx$[{"label": "Monday, Tuesday, Thursday, Friday, Saturday, Sunday", "value": "11:00 - 20:00"}, {"label": "Wednesday", "value": "Closed"}]$lx$::jsonb, last_updated = now()
where slug = 'chinese-combo-thai-tucson' and status = 'live' and hours_json = '[]'::jsonb;

commit;
