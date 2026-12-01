-- Rollback for listing-fixes-2026-12-bare-dining-a-part3.sql (issue #597). Writes back production values read on 2026-12-01.

begin;

update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Roll Avenue Ice Cream Rolls is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'roll-avenue-ice-cream-rolls-mesa';
update public.businesses set name_en = 'Sizzling & Ramen', short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Sizzling & Ramen is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'sizzling-and-ramen-mesa';
update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Sweet Time Bakery is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'sweet-time-bakery-mesa';
update public.businesses set short_description_en = 'Dining and food listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Thai Spices is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'thai-spices-mesa';

commit;
