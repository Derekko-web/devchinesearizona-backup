-- Rollback for listing-fixes-2026-12-bare-c-hide-medical.sql (issue #617).

begin;

update public.businesses set status = 'live', last_updated = now()
where status = 'suppressed' and slug in (
  'beijing-acupuncture-and-health-center-mesa', 'hi-tech-dentistry-mesa', 'yjp-spine-center-mesa');

commit;
