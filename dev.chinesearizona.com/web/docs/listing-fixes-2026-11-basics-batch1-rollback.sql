-- Rollback for listing-fixes-2026-11-basics-batch1.sql (issue #568).
-- Writes back the production values read on 2026-11-29. One transaction.

begin;

update public.businesses set phone = NULL, last_updated = now() where slug = 'angela-liu-lpc-gilbert';
update public.businesses set phone = NULL, last_updated = now() where slug = 'june-lin-lee-lmft-tempe';
update public.businesses set phone = NULL, last_updated = now() where slug = 'kuo-yi-chung-phd-mesa';
update public.businesses set phone = NULL, last_updated = now() where slug = 'michelle-fowler-lpc-mesa';
update public.businesses set phone = NULL, last_updated = now() where slug = 'petty-go-lamft-glendale';
update public.businesses set phone = NULL, last_updated = now() where slug = 'shiru-zhou-lpc-scottsdale';
update public.businesses set phone = NULL, last_updated = now() where slug = 'wen-chien-lin-lpc-tempe';
update public.businesses set address = '60 years. More About OUr History get in touch Address First Chinese Baptist Church 4910 E. Earll Drive Phoenix, AZ 85018', name_zh_tw = NULL, short_description_en = 'We invite you to worship with us at First Chinese Baptist Church of Phoenix!', short_description_zh_tw = NULL, description_en = 'We invite you to worship with us at First Chinese Baptist Church of Phoenix! English service: 9:30 AM, Chinese service, 11:00AM.', description_zh_tw = NULL, last_updated = now() where slug = 'first-chinese-baptist-church-phoenix';
update public.businesses set address = '21012 S Greenfield Rd, Gilbert, AZ 85298', email = 'info@azgcc.org', short_description_en = 'Christian church for Chinese from East valley, Gilbert, Mesa, Chandler, Queen Creek, tempe, Scottsdale, greater phoenix', short_description_zh_tw = NULL, description_en = 'Christian church for Chinese from East valley, Gilbert, Mesa, Chandler, Queen Creek, tempe, Scottsdale, greater phoenix', description_zh_tw = NULL, last_updated = now() where slug = 'gilbert-chinese-church-gilbert';
update public.businesses set address = '1116 S Dobson Rd, Mesa, AZ 85202', website = NULL, short_description_en = 'Finance and practical listing inside Dobson Square in Mesa.', short_description_zh_tw = NULL, description_en = 'P & Y Insurance is listed within Dobson Square in Mesa. This profile was generated from plaza directory sources and map-based verification, so direct business contact details may still be incomplete.', description_zh_tw = NULL, last_updated = now() where slug = 'p-and-y-insurance-mesa';
update public.businesses set languages = array['English','Mandarin','Traditional Chinese']::text[], last_updated = now() where slug = 'chinese-linguistic-school-of-phoenix-mesa';
update public.businesses set languages = array['English','Mandarin','Traditional Chinese']::text[], last_updated = now() where slug = 'contemporary-chinese-school-of-arizona-tempe';
update public.businesses set languages = array['English','Mandarin','Traditional Chinese']::text[], last_updated = now() where slug = 'phoenix-chinese-center-glendale';

commit;
