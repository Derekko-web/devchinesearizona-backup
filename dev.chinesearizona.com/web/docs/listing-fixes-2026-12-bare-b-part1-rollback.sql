-- Rollback for listing-fixes-2026-12-bare-b-part1.sql (issue #605). Writes back production values read on 2026-12-01.

begin;

update public.businesses set short_description_en = 'Shopping and retail listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Hong Kong Gifts is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'hong-kong-gifts-mesa';
update public.businesses set short_description_en = 'Shopping and retail listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Claw Zone is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'claw-zone-mesa';
update public.businesses set short_description_en = 'Shopping and retail listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Cloud Studio is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'cloud-studio-mesa';
update public.businesses set short_description_en = 'Beauty and wellness listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Populus Beauty is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'populus-beauty-mesa';

commit;
