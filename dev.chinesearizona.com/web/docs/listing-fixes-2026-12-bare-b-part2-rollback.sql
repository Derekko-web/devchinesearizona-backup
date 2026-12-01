-- Rollback for listing-fixes-2026-12-bare-b-part2.sql (issue #605). Writes back production values read on 2026-12-01.

begin;

update public.businesses set short_description_en = 'Beauty and wellness listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Thai Foot Massage is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'thai-foot-massage-mesa';
update public.businesses set short_description_en = 'Beauty and wellness listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Heads Up! Spa is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'heads-up-spa-mesa';
update public.businesses set short_description_en = 'Beauty and wellness listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Hung''s Hair Design by Victor is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'hung-s-hair-design-by-victor-mesa';
update public.businesses set short_description_en = 'Everyday local service listing inside Mekong Plaza in Mesa.', short_description_zh_tw = NULL, description_en = 'Global Courier Express is listed within Mekong Plaza in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'global-courier-express-mesa';

commit;
