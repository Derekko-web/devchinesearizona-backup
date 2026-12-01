-- Rollback for listing-fixes-2026-12-bare-dining-a-part1.sql (issue #597). Writes back production values read on 2026-12-01.

begin;

update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Bún Bò Huế is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'bun-bo-hue-mesa';
update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Coconut Jelly King is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'coconut-jelly-king-mesa';
update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Cơm Tấm Thuận Kiều is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'com-tam-thuan-kieu-mesa';
update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Haidilao is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'haidilao-mesa';

commit;
