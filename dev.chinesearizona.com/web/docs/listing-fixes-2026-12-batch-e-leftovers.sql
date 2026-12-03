-- Listings batch E (issue #639). Data only. CEO applies after review. Each statement stands alone and can be skipped.

begin;

-- 1. TESO Life (Chandler): confirmed on TESO Group's own store list (TESO Life Chandler, NE corner of Chandler Blvd and Dobson Rd).
-- The old website now shows a paused online shop, so it points to the chain's store list. New text replaces a process sentence.
-- Guarded on the old English description and website.
update public.businesses set
  name_en = $lx$TESO Life$lx$,
  website = $lx$https://www.teso-group.com/en/locations$lx$,
  short_description_en = $lx$Asian lifestyle store in Chandler selling beauty products, snacks, home goods, toys, stationery and pet supplies.$lx$,
  short_description_zh_tw = $lx$錢德勒（Chandler）的亞洲生活風格商店，販售美妝、零食、家居用品、玩具、文具及寵物用品。$lx$,
  description_en = $lx$TESO Life is an Asian lifestyle retail chain, and its Chandler store is at the northeast corner of W Chandler Blvd and N Dobson Rd. The chain describes its stores as a one-stop shop for daily needs, from beauty products and snacks to home goods, toys, stationery and pet supplies. Details from TESO Group's own website, checked December 2026.$lx$,
  description_zh_tw = $lx$TESO Life 是亞洲生活風格零售連鎖品牌，錢德勒（Chandler）門市位於 W Chandler Blvd 與 N Dobson Rd 交叉口東北角。品牌表示門市是滿足日常所需的一站式購物地點，商品涵蓋美妝、零食、家居用品、玩具、文具及寵物用品。資料依據 TESO Group 官方網站，2026 年 12 月查核。$lx$,
  search_aliases = coalesce(search_aliases, '{}') || array(select x from unnest(array['TESO', '特搜']::text[]) x where not (x = any(coalesce(search_aliases, '{}')))),
  last_updated = now()
where slug = 'teso-life-chandler' and md5(description_en) = '218f0fbead7d33b43d35cf7b16319dc8' and website = 'https://www.tesolife.com/en/';

-- 2. Yu Tian Xia Hot Pot: remove the stray search alias azhotpot.com (that domain now serves an unrelated site).
update public.businesses set search_aliases = array_remove(search_aliases, 'azhotpot.com'), last_updated = now()
where slug = 'yu-tian-xia-hot-pot-mesa' and 'azhotpot.com' = any(search_aliases);

commit;
