-- Listing fixes for the businesses in the first sales emails (issue #547).
-- Data only. One transaction. Each update is guarded on the value it replaces,
-- so running it twice changes nothing. Rollback: listing-fixes-2026-11-email-listings-rollback.sql
-- Sources checked 2026-11-29; see docs/listing-fixes-2026-11-email-listings.md.

begin;

-- Hedy Li: own site's title says "Chinese-Speaking Realtor" and its heading "Chinese Realtor",
-- with no dialect named, so languages = {English, Chinese}. Copy rewritten without pronouns
-- (the site uses none) and to the site's own words. Tags get Chinese versions.
update public.businesses set
  languages = array['English','Chinese'],
  services_json = '[{"en":"Chinese-Speaking Realtor","zh":"會說中文的房地產經紀人"},{"en":"Phoenix Metro Area","zh":"大鳳凰城地區"},{"en":"Investment Real Estate","zh":"投資型房地產"}]'::jsonb,
  search_aliases = search_aliases || array['Chinese-speaking','中文服務','房地產經紀人','投資型房地產'],
  description_en = $lx$Hedy Li is a Realtor in the Phoenix metro area. Hedy Li's own website describes a Chinese-speaking Realtor specializing in investment real estate for out-of-state investors, and says Hedy Li has helped buyers and sellers succeed for over 16 years. The site gives no office address, so only the service area is shown here. Call 626-235-2358 or email hedyli10@gmail.com. Languages as stated on Hedy Li's own website, which says Chinese without naming a dialect, checked November 2026.$lx$,
  description_zh_tw = $lx$Hedy Li 是大鳳凰城地區的房地產經紀人。個人網站介紹為會說中文的房地產經紀人，專長投資型房地產，特別服務外州投資人，並表示已協助買賣雙方超過 16 年。網站未列出辦公室地址，因此這裡只列出服務地區。電話 626-235-2358，電子郵件 hedyli10@gmail.com。語言資訊依據其個人網站（網站寫「中文」，未註明國語或粵語），2026 年 11 月查核。$lx$,
  last_updated = now()
where slug = 'hedy-li-phoenix' and languages = array['English'];

-- Eastern Art Academy: tags were Simplified Chinese in the English field with no Chinese field.
-- Now Traditional Chinese with an English version. The tag repeating the school's own name is dropped.
-- City stays Chandler (site footer: 3029 N Alma School Rd, Suite 225, Chandler, AZ 85224). Slug unchanged.
update public.businesses set
  services_json = '[{"en":"Phoenix Spring gala","zh":"鳳凰之春"},{"en":"Chinese New Year gala","zh":"華人春晚"},{"en":"Arts education","zh":"藝術教育"},{"en":"US-China arts and education exchange","zh":"美中藝術教育交流"}]'::jsonb,
  last_updated = now()
where slug = 'eastern-art-academy-phoenix' and services_json::text like '%凤凰之春%';

-- Tak Sun: hours from the Comparion agent page (Mon-Fri 8:30am-5pm, evenings by appointment, weekends closed).
update public.businesses set
  hours_json = '[{"label":"Monday, Tuesday, Wednesday, Thursday, Friday","value":"08:30 - 17:00"},{"label":"Saturday, Sunday","value":"Closed"}]'::jsonb,
  description_en = description_en || $lx$ The agent page lists office hours of Monday to Friday, 8:30am to 5pm, with evening appointments available.$lx$,
  description_zh_tw = description_zh_tw || $lx$代理人頁面列出的辦公時間為週一至週五上午 8 點 30 分至下午 5 點，晚間可預約。$lx$,
  last_updated = now()
where slug = 'tak-sun-comparion-insurance-chandler' and hours_json = '[]'::jsonb;

-- Apex Dental Care: hours from the practice's own site (already in the description; now in the hours field too).
update public.businesses set
  hours_json = '[{"label":"Monday","value":"07:00 - 18:00"},{"label":"Tuesday","value":"10:00 - 18:00"},{"label":"Wednesday, Thursday","value":"07:00 - 17:00"},{"label":"Friday","value":"10:00 - 13:00"},{"label":"Saturday, Sunday","value":"Closed"}]'::jsonb,
  last_updated = now()
where slug = 'apex-dental-care-gilbert' and hours_json = '[]'::jsonb;

-- Wiser Counseling: the page had no phone. Number from Anna Liu's own Psychology Today profile
-- ("Call me today for a free consultation"). Copy adds in-person and Zoom sessions and the free consultation.
update public.businesses set
  phone = '(602) 666-9671',
  description_en = description_en || $lx$ Sessions are offered in person and online over Zoom, and the profile offers a free 15-minute phone consultation at (602) 666-9671.$lx$,
  description_zh_tw = description_zh_tw || $lx$提供面談及 Zoom 線上諮商，個人頁面並提供 15 分鐘免費電話諮詢，電話 (602) 666-9671。$lx$,
  last_updated = now()
where slug = 'wiser-counseling-anna-liu-scottsdale' and phone is null;

-- Dr. Win Realty: email published on the firm's contact page.
update public.businesses set email = 'drwinrealty@gmail.com', last_updated = now()
where slug = 'dr-win-realty-phoenix' and email is null;

-- Swee Ng: email published on Swee Ng's own site.
update public.businesses set email = 'sweeng.re@gmail.com', last_updated = now()
where slug = 'swee-ng-realtor-gilbert' and email is null;

commit;
