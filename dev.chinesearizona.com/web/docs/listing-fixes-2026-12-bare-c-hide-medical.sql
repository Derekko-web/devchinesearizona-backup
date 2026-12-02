-- Hide three medical listings that cannot be confirmed at their address (issue #617). Data only. CEO applies after review.
-- Same rule as the main hide file. Kept separate because the assignment named dining, shopping, beauty-wellness and
-- local-services; skip this file if medical listings should wait.
-- beijing-acupuncture-and-health-center-mesa: no source found at all, NPI registry has no match.
-- hi-tech-dentistry-mesa: not in the Mekong Plaza directory; NPI record last updated 2011; directories disagree on the phone.
-- yjp-spine-center-mesa: NPI record (last updated 2020) has Glendale as its main office and Mesa as a second location.

begin;

update public.businesses set status = 'suppressed', last_updated = now()
where status = 'live' and owner_profile_id is null and coalesce(sponsored, false) = false
  and coalesce(phone, '') = '' and coalesce(website, '') = '' and hours_json = '[]'::jsonb
  and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = ''
  and slug in (
  'beijing-acupuncture-and-health-center-mesa', 'hi-tech-dentistry-mesa', 'yjp-spine-center-mesa');

commit;
