-- One-time backfill of businesses.profession for listings live on 2026-11-29
-- (issue #533). Run after 20261129_add_business_profession.sql. Only listings
-- whose own name, description or aliases make the profession certain are set;
-- everything else stays null. Never overwrites a profession already set, and
-- leaves last_updated alone (nothing about the business itself changed).
update public.businesses as b
set profession = v.profession
from (values
  -- Physicians (MD / DO in the listing name, "doctor physician" alias)
  ('alan-wang-md-phoenix', 'physician'),
  ('albert-hsia-do-chandler', 'physician'),
  ('alfredo-lim-md-phoenix', 'physician'),
  ('angela-feng-do-mesa', 'physician'),
  ('da-wei-liao-md-phoenix', 'physician'),
  ('david-wang-md-chandler', 'physician'),
  ('i-hui-chiang-md-phoenix', 'physician'),
  ('jen-jung-pan-md-phoenix', 'physician'),
  ('jennifer-huang-md-peoria', 'physician'),
  ('jenny-ho-do-glendale', 'physician'),
  ('jimmy-chim-md-phoenix', 'physician'),
  ('jinmeng-zhang-md-peoria', 'physician'),
  ('lin-zhao-md-phoenix', 'physician'),
  ('michael-lee-md-phoenix', 'physician'),
  ('mimi-chao-md-mesa', 'physician'),
  ('qi-zhang-md-glendale', 'physician'),
  ('qing-zhao-md-chandler', 'physician'),
  ('rong-bai-md-phoenix', 'physician'),
  ('rong-guo-md-glendale', 'physician'),
  ('rosanne-kho-md-phoenix', 'physician'),
  ('vicky-chen-yang-md-peoria', 'physician'),
  ('wilber-su-md-phoenix', 'physician'),
  ('ying-li-md-phoenix', 'physician'),
  -- Dentists (dental practice / DDS / DMD / periodontist)
  ('apex-dental-care-gilbert', 'dentist'),
  ('api-dental-group-phoenix', 'dentist'),
  ('dobson-warner-dentistry-chandler', 'dentist'),
  ('hi-tech-dentistry-mesa', 'dentist'),
  ('jeffrey-chow-dds-gilbert', 'dentist'),
  -- Acupuncture (in the business name)
  ('beijing-acupuncture-and-health-center-mesa', 'acupuncture'),
  -- Mental health (LPC, LMFT, LAMFT, LCSW, psychologist)
  ('angela-liu-lpc-gilbert', 'mental-health'),
  ('june-lin-lee-lmft-tempe', 'mental-health'),
  ('kuo-yi-chung-phd-mesa', 'mental-health'),
  ('michelle-fowler-lpc-mesa', 'mental-health'),
  ('petty-go-lamft-glendale', 'mental-health'),
  ('shiru-zhou-lpc-scottsdale', 'mental-health'),
  ('wen-chien-lin-lpc-tempe', 'mental-health'),
  ('wiser-counseling-anna-liu-scottsdale', 'mental-health'),
  -- Attorneys (law firm / law office)
  ('joyce-h-huang-pllc-tempe', 'attorney'),
  ('law-offices-of-david-dai-tempe', 'attorney'),
  -- Accountants and tax preparers (CPA firms; bookkeeping and tax office)
  ('cpa-worldwide-tax-service-chandler', 'accountant'),
  ('grace-chen-cpa-tempe', 'accountant'),
  ('lin-rawlinson-cpa-chandler', 'accountant'),
  ('jc-financial-services-phoenix', 'accountant'),
  -- Insurance (agents, agencies, Medicare advisors)
  ('axia-senior-insurance-advisors-chandler', 'insurance'),
  ('joseph-lau-state-farm-chandler', 'insurance'),
  ('katie-lau-state-farm-mesa', 'insurance'),
  ('tak-sun-comparion-insurance-chandler', 'insurance'),
  ('wong-insurance-agency-mesa', 'insurance'),
  ('p-and-y-insurance-mesa', 'insurance'),
  -- Financial advisors
  ('alexander-lu-merrill-scottsdale', 'financial-advisor'),
  ('daisy-zhu-merrill-scottsdale', 'financial-advisor'),
  ('jane-zheng-merrill-phoenix', 'financial-advisor'),
  -- Realtors (agents and brokerages)
  ('charlotte-chang-peoria', 'realtor'),
  ('christy-crouse-scottsdale', 'realtor'),
  ('desert-river-realty-phoenix', 'realtor'),
  ('grace-tung-gilbert', 'realtor'),
  ('hedy-li-phoenix', 'realtor'),
  ('jean-woodland-scottsdale', 'realtor'),
  ('jill-yen-roi-properties-phoenix', 'realtor'),
  ('ling-zhu-phoenix', 'realtor'),
  -- Chinese and language schools
  ('az-hope-chinese-school-chandler', 'language-school'),
  ('chinese-linguistic-school-of-phoenix-mesa', 'language-school'),
  ('contemporary-chinese-school-of-arizona-tempe', 'language-school'),
  ('eastern-art-academy-phoenix', 'language-school'),
  ('greater-phoenix-chinese-christian-school-chandler', 'language-school'),
  ('phoenix-chinese-center-glendale', 'language-school'),
  ('tucson-chinese-school-tucson', 'language-school')
) as v(slug, profession)
where b.slug = v.slug
  and b.profession is null;

-- Left null on purpose (profession not certain from the listing's own data):
-- yjp-spine-center-mesa (spine center: chiropractic, physical therapy or medical?),
-- fu-jing-funding-llc-mesa (funding: lender or other?), arizona-asian-american-bar-association-phoenix
-- and asian-real-estate-association-of-america-greater-phoenix-phoenix (associations, not practices),
-- asian-american-journalists-association-at-asu-phoenix (student club), an-lac-mesa (decor shop).
