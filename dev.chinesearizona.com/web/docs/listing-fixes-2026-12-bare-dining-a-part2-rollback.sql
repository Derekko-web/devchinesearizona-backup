-- Rollback for listing-fixes-2026-12-bare-dining-a-part2.sql (issue #597). Writes back production values read on 2026-12-01.

begin;

update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Hong Kong Cafe is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'hong-kong-cafe-mesa';
update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Meet Fresh is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'meet-fresh-mesa';
update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Mekong Supermarket is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'mekong-supermarket-mesa';
update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Mekong Vietnamese Sandwiches is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'mekong-vietnamese-sandwiches-mesa';

commit;
