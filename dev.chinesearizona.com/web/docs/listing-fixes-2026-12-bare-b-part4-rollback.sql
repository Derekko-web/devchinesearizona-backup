-- Rollback for listing-fixes-2026-12-bare-b-part4.sql (issue #605). Writes back production values read on 2026-12-01.

begin;

update public.businesses set phone = NULL, hours_json = '[]'::jsonb, short_description_en = 'Dining and food listing inside Dobson Square in Mesa.', short_description_zh_tw = NULL, description_en = 'Hodori is listed within Dobson Square in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'hodori-mesa';
update public.businesses set short_description_en = 'Dining and food listing inside Dobson Square in Mesa.', short_description_zh_tw = NULL, description_en = 'Daruma is listed within Dobson Square in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'daruma-mesa';
update public.businesses set short_description_en = 'Dining and food listing inside Mesa Main Marketplace / H Mart in Mesa.', short_description_zh_tw = NULL, description_en = 'Tipsy Chicken is listed within Mesa Main Marketplace / H Mart in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'tipsy-chicken-mesa';

commit;
