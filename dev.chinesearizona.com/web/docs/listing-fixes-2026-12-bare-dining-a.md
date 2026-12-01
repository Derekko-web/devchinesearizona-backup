# Bare dining listings, batch A (issue #597)

CEO assignment 2026-12-01: fill in the bare live listings, dining first. Bare means no phone, no hours and no Chinese description. Production had 77 bare listings, 44 of them dining. This batch fills 19: the Chandler Ranch (99 Ranch Market plaza) listings and the Mekong Plaza listings that can be confirmed.

Data only. **CEO applies after review.** Nothing was written to production by Listings.

**Applied to production by the CEO on 2026-12-01: 19 rows** (parts 1, 3, 4 and 5 in full; part 2 without Hong Kong Cafe). Bare public listings 77 → 58.

**Correction:** the first version of this batch also filled `hong-kong-cafe-mesa`, saying the plaza directory showed no "coming soon" note for it. That was wrong. The directory lays names out in threes, and the text after each group belongs to the first name in it; Hong Kong Cafe's group reads "Coming soon!!". The listing was removed from part 2, its rollback and the verify file. Under the CEO's rule of 2026-12-01, a place that has not opened is hidden until it opens; Hong Kong Cafe and Udon Shin go in batch B's hide file.

## Files

| File | What |
|---|---|
| `listing-fixes-2026-12-bare-dining-a-part1.sql` … `part5.sql` | 4 listings each (part 2 has 3), one transaction per file, each under 8 KB. Each update is guarded on the listing still being bare, so a re-run changes nothing. Parts can run in any order. |
| `…-part1-rollback.sql` … `part5-rollback.sql` | Write back the production values read on 2026-12-01. |
| `listing-fixes-2026-12-bare-dining-a-verify.sql` | Read-only check. **Expected result after all five parts: one row, `listings = 19`, `all_fields_match = 19`, `mismatched` empty.** It compares an md5 of every changed text field (name, address, phone where changed; short and long descriptions in both languages) with the value in the files. |

Staged on dev 2026-12-01 (before the correction, so dev also holds Hong Kong Cafe's text): all guards held and the verify query matched every row.

## What changed

Every listing gets an English and a Traditional Chinese short description and description, stating only facts from the cited sources. The old English text was the plaza-import placeholder ("…generated from plaza directory sources…").

- **Two phones and three addresses**, each where two independent sources agree.
- **Two names corrected**, both with two sources: Sizzling & Ramen to **Sizzling House**, and 85 Degrees to **85°C Bakery Cafe**. Slugs unchanged.
- **No hours.** The only pages that carry hours here are online-ordering pages on Toast and DoorDash, and both refuse automated reads.
- **No Chinese names.** None of these businesses' own pages could be read to show one.
- **No photos, no languages.** Restaurants stay English only.

## Sources

| Short name | Link | Used for |
|---|---|---|
| Mekong directory | https://mekongplaza.com/stores-1 | The plaza owner's own store directory, read 2026-12-01: confirms each Mekong tenant is listed now, plus its own one-line descriptions |
| New Times guide | https://www.phoenixnewtimes.com/food-drink/restaurants-at-mekong-plaza-in-mesa-dining-guide-40627725/ | Phoenix New Times, "every restaurant at Mekong Plaza", December 12, 2025 |
| What Now: Coconut Jelly King | https://whatnow.com/?p=170461 | Founded in Los Angeles |
| MxSW: A Ma's | https://mouthbysouthwest.com/2024/03/26/a-mas-kitchen-pho-in-chandler-specializes-in-the-vietnamese-soup | Address #15, phone 480-275-8450, menu |
| Chandler Independent: A Ma's | https://www.yourvalley.net/chandler-independent/stories/chandler-vietnamese-eatery-focuses-on-pho-beef-dishes,487036 | Address No. 15, phone 480-275-8450 (second source) |
| Visit Chandler: Vietnamese | https://www.visitchandler.com/blog/post/must-try-vietnamese-restaurants-in-chandler/ | Cyclo: 1919 W Chandler Blvd #2, (480) 963-4490, description |
| New Times: Cyclo | https://www.phoenixnewtimes.com/location/cyclo-vietnamese-cuisine-6496471 | Cyclo: same address and phone (second source), dishes |
| MxSW: Ramen Hood | https://mouthbysouthwest.com/2022/11/15/ramen-hood-opens-2nd-location-in-99-ranch-market-plaza-in-chandler | Second location, build-your-own bowls, drinks |
| What Now: Ramen Hood | https://whatnow.com/phoenix/restaurants/ramen-hood-to-bring-rich-flavors-to-chandler-ranch/ | Chandler Ranch, second location |
| New Times: 85°C | https://www.phoenixnewtimes.com/food-drink/arizonas-first-85-c-bakery-cafe-is-now-open-in-chandler-14916817/ | First Arizona store, next to 99 Ranch, breads named |
| What Now: 85°C | https://whatnow.com/phoenix/restaurants/85c-bakery-cafe-makes-progress-on-new-chandler-location/ | 1912 W Chandler Blvd (from a city permit) |
| MxSW: Meet Fresh | https://mouthbysouthwest.com/2021/10/26/now-open-taiwanese-dessert-shop-meet-fresh-in-chandler | Arizona debut in the 99 Ranch Market center |

## Evidence per listing

| Listing | Exists now | Facts in the copy | Field changes |
|---|---|---|---|
| `bun-bo-hue-mesa` | Mekong directory | New Times guide: noodle soups, rice rolls, stuffed pancakes | Text only |
| `coconut-jelly-king-mesa` | Mekong directory | New Times guide: coconut jelly, egg waffles, durian crepe cake; What Now: founded in LA | Text only (suite 104 has one source only, not added) |
| `com-tam-thuan-kieu-mesa` | Mekong directory | New Times guide: now called Broken Rice, 15+ years, no pho, broken-rice plate | Text only. Name kept: the directory still uses Cơm Tấm Thuận Kiều |
| `haidilao-mesa` | Mekong directory | New Times guide: founded in Sichuan 1994, first Arizona store opened November 2025 | Text only |
| `meet-fresh-mesa` | Mekong directory gives it a store description (not "Coming soon!!") | New Times guide: second Arizona Meet Fresh; Mekong directory: Taiwanese sweets | Text only |
| `mekong-supermarket-mesa` | Mekong directory | New Times guide and Mekong directory: anchor store, produce, meat, seafood, Asian goods | Text only |
| `mekong-vietnamese-sandwiches-mesa` | Mekong directory ("Mekong Sandwiches") | New Times guide: banh mi, 15 kinds, teas, coffee, milkshakes | Text only |
| `roll-avenue-ice-cream-rolls-mesa` | Mekong directory | New Times guide: flavors, S'mores cup; Mekong directory: Tea Avenue drinks | Text only |
| `sizzling-and-ramen-mesa` | Mekong directory ("Sizzling House") | New Times guide: Wagyu ramen, sizzling plates, BellaBot robot | **Name → Sizzling House** (directory and New Times agree) |
| `sweet-time-bakery-mesa` | Mekong directory | New Times guide: bread, pastries, cakes, hodo cakes; directory: coffee | Text only |
| `thai-spices-mesa` | Mekong directory | New Times guide: pad Thai, tom kha, curries, bar | Text only |
| `unphogettable-mesa` | Mekong directory | New Times guide: eight kinds of pho, banh mi, rice bowls | Text only |
| `wholly-grill-mesa` | Mekong directory | New Times guide: Filipino barbecue, liempo; directory: skewers, soups | Text only |
| `zhengxin-chicken-steak-mesa` | Mekong directory | New Times guide: fried-to-order wings, nuggets, chicken steaks | Text only |
| `a-ma-s-kitchen-and-pho-chandler` | Both articles (2024) | MxSW and Chandler Independent: ten kinds of pho, appetizers | **Address → 1900 W Chandler Blvd, Suite 15; phone (480) 275-8450** (both articles agree) |
| `cyclo-vietnamese-cuisine-chandler` | Visit Chandler, New Times | Visit Chandler: modern take, chef-owner; New Times: fusion and classic, vegetarian and gluten-free on request | **Address → 1919 W Chandler Blvd, Suite 2; phone (480) 963-4490** (both agree) |
| `ramen-hood-chandler` | Its Toast ordering page exists for "1940 W Chandler Blvd #12" (page refuses automated reads) | MxSW, What Now | Text only. Address not changed: What Now gives 1920 W Chandler Blvd, which conflicts with Toast |
| `85-degrees-chandler` | New Times; New Times guide (Dec 2025) | New Times: first Arizona store, breads | **Name → 85°C Bakery Cafe; address → 1912 W Chandler Blvd.** What Now cites the city permit; DoorDash's storefront is titled "85C Bakery Cafe (1912 West Chandler Boulevard)" in search results (the page itself refuses automated reads) |
| `meet-fresh-chandler` | New Times guide (Dec 2025) calls Mesa its *second* Arizona store, so Chandler was still open then | MxSW 2021: Arizona debut in the 99 Ranch Market center | Text only |

## The other 25 bare dining listings

| Listing(s) | Status |
|---|---|
| `udon-shin-mesa`, `hong-kong-cafe-mesa` | Mekong directory says **"Coming soon!!"** for both. Hidden until open: batch B's hide file. |
| `aa-ozzy-bakery-mesa`, `binh-duong-quan-mesa`, `deer-garden-signature-mesa`, `hue-gourmet-mesa`, `xian-fusing-cafe-mesa` | Listed at Mekong Plaza, but **absent from both** the plaza's directory and New Times' "every restaurant" guide. Possibly closed. Absence is not a closure notice, so none is proposed for hiding yet; batch B checks each. |
| `boba-and-brew-tea-house-chandler` | Visit Chandler lists Rapha Tea at 1900 W Chandler Blvd #17; only a directory says Rapha Tea became Boba and Brew. Not confirmed. |
| `bido-cafe` | The one owner-claimed listing; left for its owner. |
| The 16 listings in and near Dobson Square (7), Three Fountains Plaza (5), Mesa Main Marketplace (3) and Peoria (1) | Batch B. |
