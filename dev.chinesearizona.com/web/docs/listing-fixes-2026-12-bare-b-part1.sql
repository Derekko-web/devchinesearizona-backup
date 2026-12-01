-- Bare listings batch B, part 1 of 4 (issue #605). Data only. CEO applies after review.
-- Guarded on the listing still being bare (no phone, no Chinese text), so a re-run changes nothing.
-- Rollback: listing-fixes-2026-12-bare-b-part1-rollback.sql. Verify: listing-fixes-2026-12-bare-b-verify.sql. Evidence: listing-fixes-2026-12-bare-b.md.

begin;

update public.businesses set short_description_en = $lx$Mekong Plaza gift shop with traditional gifts, bamboo plants, cultural items, Japanese anime goods and stationery.$lx$, short_description_zh_tw = $lx$Mekong Plaza 的禮品店，販售傳統禮品、竹類植栽、文化擺飾、日本動漫商品及文具。$lx$, description_en = $lx$Hong Kong Gifts is a gift shop at Mekong Plaza, 66 S Dobson Rd in Mesa, with traditional gifts, bamboo plants, decorative greenery and cultural items, plus Japanese anime goods, stationery and everyday gift items. Details from Mekong Plaza's store directory, checked December 2026.$lx$, description_zh_tw = $lx$Hong Kong Gifts 是梅薩（Mesa）Mekong Plaza（66 S Dobson Rd）的禮品店，販售傳統禮品、竹類植栽、裝飾綠植及文化擺飾，也有日本動漫商品、文具及日常禮品。資料依據 Mekong Plaza 店家名錄，2026 年 12 月查核。$lx$, last_updated = now()
where slug = 'hong-kong-gifts-mesa' and coalesce(phone, '') = '' and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = '';

update public.businesses set short_description_en = $lx$Arcade-style claw machine shop in Mekong Plaza with plush toys, prizes and collectibles.$lx$, short_description_zh_tw = $lx$Mekong Plaza 的夾娃娃機店，有絨毛玩偶、獎品及收藏品。$lx$, description_en = $lx$Claw Zone is an arcade-style claw machine shop at Mekong Plaza, 66 S Dobson Rd in Mesa, filled with prizes, plush toys and collectibles to win. Details from Mekong Plaza's store directory, checked December 2026.$lx$, description_zh_tw = $lx$Claw Zone 是梅薩（Mesa）Mekong Plaza（66 S Dobson Rd）的夾娃娃機店，機台裡有各式獎品、絨毛玩偶及收藏品。資料依據 Mekong Plaza 店家名錄，2026 年 12 月查核。$lx$, last_updated = now()
where slug = 'claw-zone-mesa' and coalesce(phone, '') = '' and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = '';

update public.businesses set short_description_en = $lx$Korean-style photo booth studio in Mekong Plaza with studio lighting, backdrops and instant prints.$lx$, short_description_zh_tw = $lx$Mekong Plaza 的韓式自助照相館，有專業燈光及背景布景，可當場列印照片。$lx$, description_en = $lx$Cloud Studio is a Korean-style photo booth at Mekong Plaza, 66 S Dobson Rd in Mesa, with studio-quality lighting and modern backdrops; photos are printed on the spot. Details from Mekong Plaza's store directory, checked December 2026.$lx$, description_zh_tw = $lx$Cloud Studio 是梅薩（Mesa）Mekong Plaza（66 S Dobson Rd）的韓式自助照相館，備有攝影棚等級的燈光及現代風格背景，拍完可當場列印照片。資料依據 Mekong Plaza 店家名錄，2026 年 12 月查核。$lx$, last_updated = now()
where slug = 'cloud-studio-mesa' and coalesce(phone, '') = '' and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = '';

update public.businesses set short_description_en = $lx$Beauty shop in Mekong Plaza selling skincare, makeup and other cosmetics.$lx$, short_description_zh_tw = $lx$Mekong Plaza 的美妝店，販售保養品、彩妝及其他美容用品。$lx$, description_en = $lx$Populus Beauty is a cosmetics shop at Mekong Plaza, 66 S Dobson Rd in Mesa, with a selection of skincare, makeup and beauty essentials from established brands. Details from Mekong Plaza's store directory, checked December 2026.$lx$, description_zh_tw = $lx$Populus Beauty 是梅薩（Mesa）Mekong Plaza（66 S Dobson Rd）的美妝店，販售多個品牌的保養品、彩妝及美容必需品。資料依據 Mekong Plaza 店家名錄，2026 年 12 月查核。$lx$, last_updated = now()
where slug = 'populus-beauty-mesa' and coalesce(phone, '') = '' and coalesce(description_zh_tw, '') = '' and coalesce(short_description_zh_tw, '') = '';

commit;
