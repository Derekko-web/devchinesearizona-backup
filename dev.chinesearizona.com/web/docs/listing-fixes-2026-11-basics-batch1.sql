-- Basics batch 1 (issue #568): phones, contact details and Traditional Chinese descriptions. Data only.
-- One transaction; every update is guarded, so running it twice changes nothing.
-- Rollback: listing-fixes-2026-11-basics-batch1-rollback.sql. Sources: listing-fixes-2026-11-basics-batch1.md.

begin;

-- Therapists: the number on each one's own Psychology Today profile.
update public.businesses set phone = '(480) 630-4286', last_updated = now() where slug = 'angela-liu-lpc-gilbert' and phone is null;
update public.businesses set phone = '(928) 267-6209', last_updated = now() where slug = 'june-lin-lee-lmft-tempe' and phone is null;
update public.businesses set phone = '(480) 646-3296', last_updated = now() where slug = 'kuo-yi-chung-phd-mesa' and phone is null;
update public.businesses set phone = '(480) 470-3049', last_updated = now() where slug = 'michelle-fowler-lpc-mesa' and phone is null;
update public.businesses set phone = '(623) 288-3729', last_updated = now() where slug = 'petty-go-lamft-glendale' and phone is null;
update public.businesses set phone = '(520) 650-7660', last_updated = now() where slug = 'shiru-zhou-lpc-scottsdale' and phone is null;
update public.businesses set phone = '(480) 485-5996', last_updated = now() where slug = 'wen-chien-lin-lpc-tempe' and phone is null;

update public.businesses set address = '4910 E Earll Dr, Phoenix, AZ 85018', name_zh_tw = '鳳凰城第一華人浸信會', short_description_en = $lx$Phoenix church with Sunday worship in English at 9:30am and in Mandarin at 11am, plus small-group Bible study and a livestream.$lx$, short_description_zh_tw = $lx$鳳凰城的華人教會，週日上午 9:30 英語崇拜、11:00 國語崇拜，並有小組查經及線上直播。$lx$, description_en = $lx$First Chinese Baptist Church (鳳凰城第一華人浸信會) meets at 4910 E Earll Dr in the Arcadia area of Phoenix. The church says it is the oldest Chinese church in the Valley, begun as a mission to the Chinese community in Arizona, and has served for 60 years. Each Sunday it holds an English-speaking worship service at 9:30am and a Mandarin-speaking service at 11am, both also livestreamed, with small-group Bible study classes for adults and children. Call (602) 955-3114. Details from the church's own website, checked November 2026.$lx$, description_zh_tw = $lx$鳳凰城第一華人浸信會（First Chinese Baptist Church）位於鳳凰城 Arcadia 地區 4910 E Earll Dr。教會表示是大鳳凰城地區歷史最悠久的華人教會，最初是向亞利桑那華人社區傳福音的宣教事工，至今已有 60 年。每週日上午 9:30 有英語崇拜、11:00 有國語崇拜，兩堂都有線上直播，另有成人及兒童的主日小組查經班。電話 (602) 955-3114。資料依據教會網站，2026 年 11 月查核。$lx$, last_updated = now()
where slug = 'first-chinese-baptist-church-phoenix' and description_zh_tw is null;

update public.businesses set address = '5120 S Greenfield Rd, Gilbert, AZ 85298', email = 'admin@azgcc.org', short_description_en = $lx$Gilbert church serving Chinese families in the East Valley, with Sunday worship in Chinese at 11am and in English at 9:30am.$lx$, short_description_zh_tw = $lx$吉爾伯特的華人教會，服務東谷地區的華人家庭，週日上午 11:00 中文崇拜、9:30 英文崇拜。$lx$, description_en = $lx$Gilbert Chinese Church is a Chinese church in Gilbert serving the southeast Phoenix metro. Its website gives a new address, 5120 S Greenfield Rd, Gilbert (formerly 21012 S Greenfield Rd). Sunday worship is in Chinese at 11am and in English at 9:30am, and the church runs children's, youth, English-language, small-group and adult Sunday school ministries. Call 480-280-3277 or email admin@azgcc.org. Details from the church's own website, checked November 2026.$lx$, description_zh_tw = $lx$Gilbert Chinese Church 是位於吉爾伯特（Gilbert）的華人教會，服務大鳳凰城東南地區。教會網站列出新地址 5120 S Greenfield Rd, Gilbert（原址為 21012 S Greenfield Rd）。主日中文崇拜為上午 11:00，英文崇拜為上午 9:30，並有兒童、青少年、英文、小組及成人主日學等事工。電話 480-280-3277，電子郵件 admin@azgcc.org。資料依據教會網站，2026 年 11 月查核。$lx$, last_updated = now()
where slug = 'gilbert-chinese-church-gilbert' and description_zh_tw is null;

update public.businesses set address = '1116 S Dobson Rd, Suite 131, Mesa, AZ 85202', website = 'https://pyinsurance.com/', short_description_en = $lx$Mesa insurance agency offering auto, home, small business, health, life, annuity, disability and long-term care coverage.$lx$, short_description_zh_tw = $lx$梅薩的保險代理公司，提供汽車、房屋、小型企業、健康、人壽、年金、失能及長期照護保險。$lx$, description_en = $lx$P&Y Insurance is an insurance agency at 1116 S Dobson Rd, Suite 131, in Mesa. Its website lists auto insurance for cars, motorcycles, trailers and RVs; home and property coverage including rental properties, renters and condominiums; small business policies such as commercial auto, liability umbrella and workers' compensation; individual and group health; term, whole and universal life; fixed and indexed annuities; and disability and long-term care. The site takes quote requests through a contact form and lists no phone number. Details from the agency's own website, checked November 2026.$lx$, description_zh_tw = $lx$P&Y Insurance 是位於梅薩（Mesa）1116 S Dobson Rd, Suite 131 的保險代理公司。網站列出的服務包括汽車保險（汽車、機車、拖車及露營車）、房屋與財產保險（含出租物業、租客及公寓）、小型企業保單（如商用車、責任傘式及勞工賠償保險）、個人與團體健康保險、定期、終身及萬能壽險、固定及指數型年金，以及失能與長期照護保險。網站透過聯絡表單受理報價，未列出電話。資料依據其網站，2026 年 11 月查核。$lx$, last_updated = now()
where slug = 'p-and-y-insurance-mesa' and website is null;

-- 'Traditional Chinese' is a writing system, not a spoken language; the page showed it untranslated.
update public.businesses set languages = array_remove(languages, 'Traditional Chinese'), last_updated = now() where slug = 'chinese-linguistic-school-of-phoenix-mesa' and 'Traditional Chinese' = any(languages);
update public.businesses set languages = array_remove(languages, 'Traditional Chinese'), last_updated = now() where slug = 'contemporary-chinese-school-of-arizona-tempe' and 'Traditional Chinese' = any(languages);
update public.businesses set languages = array_remove(languages, 'Traditional Chinese'), last_updated = now() where slug = 'phoenix-chinese-center-glendale' and 'Traditional Chinese' = any(languages);

commit;
