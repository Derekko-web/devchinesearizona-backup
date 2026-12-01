-- Bare listings batch B, part 2 of 4 (issue #605). Data only. CEO applies after review.
-- Guarded on the listing still being bare (no phone, no Chinese text), so a re-run changes nothing.
-- Rollback: listing-fixes-2026-12-bare-b-part2-rollback.sql. Verify: listing-fixes-2026-12-bare-b-verify.sql. Evidence: listing-fixes-2026-12-bare-b.md.

begin;

update public.businesses set short_description_en = $lx$Foot massage and reflexology in Mekong Plaza.$lx$, short_description_zh_tw = $lx$Mekong Plaza 的腳底按摩及反射療法店。$lx$, description_en = $lx$Thai Foot Massage offers foot massage and reflexology at Mekong Plaza, 66 S Dobson Rd in Mesa, with sessions tailored to each client. Details from Mekong Plaza's store directory, checked December 2026.$lx$, description_zh_tw = $lx$Thai Foot Massage 位於梅薩（Mesa）Mekong Plaza（66 S Dobson Rd），提供腳底按摩及反射療法，療程可依個人需求調整。資料依據 Mekong Plaza 店家名錄，2026 年 12 月查核。$lx$, last_updated = now()
where slug = 'thai-foot-massage-mesa' and coalesce(phone, '') = '' and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = '';

update public.businesses set short_description_en = $lx$Mekong Plaza spa for scalp therapy, head massage and hair care treatments.$lx$, short_description_zh_tw = $lx$Mekong Plaza 的頭皮護理館，提供頭皮療程、頭部按摩及護髮服務。$lx$, description_en = $lx$Heads Up! Spa is a specialty spa at Mekong Plaza, 66 S Dobson Rd in Mesa, offering scalp therapy, head massage and hair care treatments. Details from Mekong Plaza's store directory, checked December 2026.$lx$, description_zh_tw = $lx$Heads Up! Spa 是梅薩（Mesa）Mekong Plaza（66 S Dobson Rd）的頭皮護理館，提供頭皮療程、頭部按摩及護髮服務。資料依據 Mekong Plaza 店家名錄，2026 年 12 月查核。$lx$, last_updated = now()
where slug = 'heads-up-spa-mesa' and coalesce(phone, '') = '' and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = '';

update public.businesses set short_description_en = $lx$Full-service hair salon in Mekong Plaza for haircuts, washing and styling.$lx$, short_description_zh_tw = $lx$Mekong Plaza 的美髮沙龍，提供剪髮、洗髮及造型服務。$lx$, description_en = $lx$Hung's Hair Design is a full-service hair salon at Mekong Plaza, 66 S Dobson Rd in Mesa, offering haircuts, hair washing and styling, from quick trims to full makeovers. Details from Mekong Plaza's store directory, checked December 2026.$lx$, description_zh_tw = $lx$Hung's Hair Design 是梅薩（Mesa）Mekong Plaza（66 S Dobson Rd）的美髮沙龍，提供剪髮、洗髮及造型，從簡單修剪到整體改造都有。資料依據 Mekong Plaza 店家名錄，2026 年 12 月查核。$lx$, last_updated = now()
where slug = 'hung-s-hair-design-by-victor-mesa' and coalesce(phone, '') = '' and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = '';

update public.businesses set short_description_en = $lx$Courier and express shipping in Mekong Plaza for personal and business packages and documents, including international.$lx$, short_description_zh_tw = $lx$Mekong Plaza 的快遞公司，為個人及企業寄送包裹與文件，也承辦國際快遞。$lx$, description_en = $lx$Global Courier Express offers courier and express shipping at Mekong Plaza, 66 S Dobson Rd in Mesa, for personal and business customers, from international packages to important documents. Details from Mekong Plaza's store directory, checked December 2026.$lx$, description_zh_tw = $lx$Global Courier Express 位於梅薩（Mesa）Mekong Plaza（66 S Dobson Rd），為個人及企業客戶提供快遞與速件寄送服務，從國際包裹到重要文件都可處理。資料依據 Mekong Plaza 店家名錄，2026 年 12 月查核。$lx$, last_updated = now()
where slug = 'global-courier-express-mesa' and coalesce(phone, '') = '' and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = '';

commit;
