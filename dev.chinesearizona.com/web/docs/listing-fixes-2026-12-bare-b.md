# Bare listings, batch B (issue #605)

Follows batch A (#597, 19 rows applied 2026-12-01; bare public listings 77 → 58). Data only. **CEO applies after review.**

## Files

| File | What |
|---|---|
| `listing-fixes-2026-12-bare-b-part1.sql` … `part4.sql` | 15 bare listings filled (4, 4, 4, 3). Guarded on the listing still being bare. |
| `listing-fixes-2026-12-bare-b-chain-names.sql` | Chinese names for 4 batch A chain listings. Guarded on the batch A Chinese description still being in place (md5). |
| `listing-fixes-2026-12-bare-b-hide.sql` | 5 listings hidden (`status = 'suppressed'`). |
| `…-rollback.sql` for each | Write back the values read on 2026-12-01 (the chain-names rollback restores the batch A text). |
| `listing-fixes-2026-12-bare-b-verify.sql` | Read-only. **Expected result after all files: `filled = 19`, `filled_match = 19`, `mismatched` empty, `hidden = 5`.** Checks an md5 of every changed text field (and of `hours_json` for Hodori) plus the new search aliases. |

Every file is under 8 KB. Staged on dev 2026-12-01: all guards held, and the verify query returned 19 / 19 / empty / 5. On dev, searching 海底撈, 鮮芋仙 or 85度C finds the right listings.

Wording follows the CEO's note of 2026-12-01: no process sentences, one source line at the end. No photos. Restaurant languages stay English only.

## Sources

| Short name | Link |
|---|---|
| Mekong directory | https://mekongplaza.com/stores-1 (read entry by entry: each block of three names is followed by the text for the first name in it) |
| Hodori site | https://hodoriaz.com/ |
| New Times: Hodori (2014) | https://www.phoenixnewtimes.com/restaurants/hodori-in-mesa-offers-korean-eats-for-adventurous-diners-6524983 |
| MxSW: Daruma (2020) | https://mouthbysouthwest.com/2020/08/19/chef-driven-japanese-restaurant-daruma-launches-in-west-mesa |
| MxSW: Daruma (2025) | https://mouthbysouthwest.com/2025/01/27/daruma-launches-ramen-shop-for-2nd-mesa-location |
| New Times: Daruma | https://www.phoenixnewtimes.com/location/daruma-11491212 |
| MxSW: Tipsy Chicken (2022) | https://mouthbysouthwest.com/2022/12/08/asian-fusion-bar-tipsy-chicken-opens-next-to-h-mart-in-west-mesa |
| 88.7 The Pulse: Tipsy Chicken (2025) | https://887thepulse.com/2025/07/09/lunch-with-lance-tipsy-chicken-korean-flavors-mesa/ |
| MINISO site | https://www.miniso.com/ (page shows 名创优品) |
| Haidilao site | https://www.haidilao.com/ (page title 海底捞) |
| Meet Fresh Taiwan site | https://www.meetfresh.com.tw/ (page title …｜鮮芋仙) |
| 85°C Taiwan site | https://www.85cafe.com/ (page title 85度C。咖啡。蛋糕。烘焙專賣店) |
| New Times: Korea Mart closed | https://www.phoenixnewtimes.com/food-drink/roundup-korea-mart-is-closed-jinya-ramen-is-here-and-a-ghost-truck-11549764/ (April 30, 2021) |
| MxSW: Toh Zan closing | https://mouthbysouthwest.com/2019/08/14/japanese-restaurant-toh-zan-nagasaki-grill-in-mesa-to-close-after-36-years |
| MxSW: Toh Zan reopening | https://mouthbysouthwest.com/2019/11/11/japanese-restaurant-toh-zan-nagasaki-grill-reopens-in-new-east-mesa-location/ |

## Filled (15)

| Listing | Facts | Field changes |
|---|---|---|
| `hong-kong-gifts-mesa` | Mekong directory: traditional gifts, bamboo plants, cultural items, anime goods, stationery | Text |
| `claw-zone-mesa` | Mekong directory: claw machines, plush toys, collectibles | Text |
| `cloud-studio-mesa` | Mekong directory: Korean-style photo booth, instant prints | Text |
| `populus-beauty-mesa` | Mekong directory: skincare, makeup | Text |
| `thai-foot-massage-mesa` | Mekong directory: foot massage, reflexology | Text |
| `heads-up-spa-mesa` | Mekong directory: scalp therapy, head massage, hair care | Text |
| `hung-s-hair-design-by-victor-mesa` | Mekong directory ("Hung's Hair Design"): haircuts, washing, styling | Text. Name not changed |
| `global-courier-express-mesa` | Mekong directory: courier, express, international | Text |
| `phoenix-int-l-travel-and-tours-mesa` | Mekong directory: flights, tours, visas, documents, notary | Text |
| `wong-insurance-agency-mesa` | Mekong directory: auto, home, business, life insurance; accounting, bookkeeping | Text (batch 1 could not confirm it existed; the directory now does) |
| `fu-jing-funding-llc-mesa` | Mekong directory: personal, business and real estate loans; property sales | Text (same as above) |
| `miniso-mesa` | Mekong directory: accessories, cosmetics, toys, household items; MINISO site: 名创优品 | Text; **name_zh_tw "MINISO / 名創優品"**; aliases 名創優品, 名创优品 |
| `hodori-mesa` | Hodori site: menu, hours, phone; New Times 2014: seafood hot pot, HoDoRi Special Soon Tofu, phone 668-7979 | Text; **phone (480) 668-7979** (own site and New Times agree); **hours from its own site**: 11am to 9pm, closed Wednesday. Suite #111 is on the own site only, so not added |
| `daruma-mesa` | MxSW 2020: opened 2020, menu; MxSW 2025: flagship, second ramen shop; New Times location page | Text. Phone and suite appear on the New Times page only, so not added |
| `tipsy-chicken-mesa` | MxSW 2022: Korean fried chicken bar next to H Mart; The Pulse 2025: fried chicken, fries with truffle garlic mayo | Text. Phone appears in MxSW only, so not added |

## Chain Chinese names (4)

Rule of 2026-12-01: a chain's Chinese name from its own corporate site or official account, in the format "English name / 中文名". The descriptions are rewritten to use the name and drop the process sentences. Both Traditional and Simplified forms go into search aliases.

| Listing | Name set | Own-site evidence |
|---|---|---|
| `haidilao-mesa` | Haidilao / 海底撈 | Haidilao's site is titled 海底捞 (Simplified); written here in Traditional, as the company rule requires |
| `meet-fresh-mesa`, `meet-fresh-chandler` | Meet Fresh / 鮮芋仙 | meetfresh.com.tw title ends "鮮芋仙". The US site shows no Chinese name |
| `85-degrees-chandler` | 85°C Bakery Cafe / 85度C | 85cafe.com title "85度C。咖啡。蛋糕。烘焙專賣店". The US site shows no Chinese name |

**Not done:** ZhengXin Chicken Steak. No page run by the chain was found that shows its Chinese name; the only one seen is a delivery-app store title.

## Hidden (5)

| Listing | Why | Evidence |
|---|---|---|
| `hong-kong-cafe-mesa` | Not open yet | Mekong directory: "Coming soon!!" |
| `udon-shin-mesa` | Not open yet | Mekong directory: "Coming soon!!" |
| `korea-mart-mesa` | Closed | New Times, April 30, 2021: "Korea Mart is closed"; the owner told The Arizona Republic there was too much competition |
| `hungs-hair-design-mesa` | Duplicate | Same salon as `hung-s-hair-design-by-victor-mesa` (filled above). The directory lists one Hung's Hair Design in Mekong Plaza, and this copy sat under Shopping |
| `nagasaki-grill-toh-zan-mesa` | Not at the listed address | MxSW: closed at Dobson and Southern in August 2019 and reopened at Recker and Brown in November 2019. Both reports come from the same outlet. A listing at the new address can come back once a current second source confirms the street address |

### Hidden until open: recheck list

| Listing | Recheck |
|---|---|
| `hong-kong-cafe-mesa` | When the Mekong directory drops "Coming soon!!" |
| `udon-shin-mesa` | When the Mekong directory drops "Coming soon!!" |

## Bare dining listings still open after batch B (18)

| Listing | Status |
|---|---|
| `aa-ozzy-bakery-mesa`, `binh-duong-quan-mesa`, `deer-garden-signature-mesa`, `xian-fusing-cafe-mesa` | Not in the Mekong directory or New Times' full Mekong guide (December 2025). No closure notice found. |
| `hue-gourmet-mesa` | Same absence. Its own site (huegourmet.netlify.app) still lists 66 S Dobson Rd Ste 126; a directory review says "Previously Hue Gourmet". Not proven closed. |
| `saketini-mesa` | 1120 S Dobson Rd is for sale as a "former Sushi/Japanese/Karaoke bar and restaurant" (LoopNet, January 2026), but no source names Saketini as closed. |
| `saigon-jade-mesa` | Directories and its delivery storefront put it at 1948 W Broadway Rd, not 1316 S Longmore. Needs a non-directory source before the address changes. |
| `dong-feng-seafood-city-mesa`, `the-street-mesa`, `tara-thai-2go-mesa`, `gangnam-bbq-mesa`, `yz-s-ktv-karaoke-cafe-mesa`, `da-pan-mesa`, `bomboba-peoria` | Only directory or aggregator sources found. |
| `snowtime-mesa` | Only a 2020 opening report (inside H Mart); current status not confirmed. |
| `jag-s-billiards-mesa`, `boba-and-brew-tea-house-chandler` | Not confirmed. |
| `bido-cafe` | The owner-claimed listing; left for its owner. |
