# Listing fixes: basics batch 2, dining (issue #572)

Reader run-through 2026-11-29, finding 6, continued from batch 1 (#568, PR #570). Dining had 144 public listings: 134 without hours, 59 without a phone, 104 without a Chinese description.

Data only, no code. SQL: `listing-fixes-2026-11-basics-batch2.sql` (26 guarded updates, one transaction). Rollback: `listing-fixes-2026-11-basics-batch2-rollback.sql` (production values read on 2026-11-29). Applied to dev on 2026-11-29: 26 rows changed; hours render in both languages, including split lunch and dinner hours. Production: CEO applies after review.

Every value comes from the business's own website, read on 2026-11-29. Restaurant languages stay `{English}` (the rule for restaurants). The new Chinese text has no Simplified characters.

## Part 1: new descriptions for 9 listings that had no Chinese description

The old English text on most of these was a plaza-import placeholder ("…was generated from plaza directory sources…"), a page's SEO line ("Glendale, AZ 85301 Chinese food for Pickup…") or a slogan ("Watch Us On PBS CHECK PLEASE!!!").

| Listing | Also changed | Source |
|---|---|---|
| `hing-loon-chinese-express-glendale` | Hours rewritten in the standard format (same times; the old ones were "12:00 PM - 08:00 PM" text) | hingloonaz.com: 4935 W Glendale Ave #13, 623-937-3488, pickup only, Sun 12-8, Mon closed, Tue-Sat 11-8 |
| `lee-lee-oriental-supermarket-chandler` | Name now **Lee Lee International Supermarkets / 利利國際超市** (the site's own name; its Chinese page says 利利国际超市); phone formatted; hours daily 8:30am-9pm | leeleesupermarket.com and /zh/ |
| `lee-lee-oriental-supermarket-peoria` | Same name; phone (623) 773-3345 and website added (had neither); hours daily 8:30am-8pm | Same |
| `lee-lee-oriental-supermarket-tucson` | Same name; street address 1990 W Orange Grove Rd (was an intersection); phone (520) 638-8328 and website added; hours daily 8:30am-8pm | Same |
| `desert-jade-phoenix` | Hours Mon-Fri 11-9, Sat 12-9, Sun closed | desertjade68.com. The site does not name its cuisine, so the copy says "restaurant". |
| `flamingo-palace-phoenix` | Suite J101 added to the address; hours daily 11-9 | flamingoaz.com |
| `chinese-combo-thai-tucson` | Suite 110 added to the address; phone formatted. No hours on the site | chinesecombotucson.menufy.com |
| `wong-s-chinese-dining-phoenix` | Hours Mon-Sat 11-3 and 4-8:30, Sun closed | wongschinesedining.com |
| `the-stone-kroean-tofu-house-mesa` | Name corrected to **The Stone Tofu House** (the import had "Kroean"); phone (480) 361-0523 added (had none); ZIP 85202 as on the site (was 85201). Slug unchanged | thestonetofuaz.com |

## Part 2: opening hours for 17 restaurants

These already had a Chinese description; each had no hours. Hours are the site's "Business Hours" where it also lists carryout or delivery hours. 16 of the 17 listed phones match the site; Noodleholics' site shows no phone, so its phone was not checked.

| Listing | Hours added |
|---|---|
| `gold-chef-chandler` | Mon, Wed, Thu, Sun 11-9; Fri-Sat 11-9:30; Tue closed |
| `golden-valley-chinese-cuisine-mesa` | Mon-Thu 11-9; Fri 11-9:30; Sat 12-9:30; Sun 12-9 |
| `grand-dragon-glendale` | Tue-Fri 11-9; Sat-Sun 12-9; Mon closed |
| `great-wall-cuisine-phoenix` | Sun-Thu 11-9; Fri-Sat 11-10 |
| `happy-bao-s-mesa` | Mon-Thu 11-8:30; Fri-Sun 11-9 |
| `heng-s-kitchen-mesa` | 10-8 daily except Wed (closed) |
| `hot-wok-chinese-restaurant-chandler` | Mon-Sat 11-9:30; Sun 12-9:30 |
| `king-s-chef-mesa` | Tue-Thu and Sun 11-9:30; Fri-Sat 11-10; Mon closed |
| `mekong-palace-mesa` | Mon-Fri 11-9; Sat-Sun 10-9 |
| `noodleholics-tucson` | Mon-Sat 11-3 and 5-9; Sun 12-3 and 5-9 |
| `spice-spirit-chinese-cuisine-bar-mesa` | Daily 11-3; dinner Sun-Thu 5-9:30, Fri-Sat 5-10 |
| `tao-garden-chandler` | Mon, Wed, Thu 11-9; Fri-Sun 11-9:30; Tue closed |
| `george-yang-s-chinese-cuisine-phoenix` | Sun-Thu 11-9:30; Fri-Sat 11-10 |
| `chen-s-noodle-house-tempe` | Tue-Sun 11-11; Mon closed |
| `wok-on-mesa` | Tue-Sun 11-8; Mon closed |
| `kim-s-chinese-kitchen-phoenix` | Lunch Mon-Fri 11-1:45; dinner Mon-Wed 4-7:30, Thu-Fri 4-8; Sat 2-8; Sun closed |
| `ba-dar-tucson` | Daily 11-8 |

## Skipped

| Listings | Why |
|---|---|
| beijing-express-tempe, chen-wok-phoenix, china-jade-tempe, china-pasta-house-tucson, dragon-express-mesa, king-wong-chinese-food-phoenix, ming-gee-chinese-food-restaurant-glendale, new-hong-kong-phoenix | Sites sit behind a "Vercel Security Checkpoint" bot check. Not bypassed. |
| ehotpot-tucson, 99-ranch-market-chandler, cactiflower-phoenix, dragon-flame-chinese-grill-tempe, old-town-taste-tempe, original-cuisine-mesa, singing-pandas-asian-restaurant-bar-chandler, tofu-king-late-night-phoenix | Sites refused automated reads (403). |
| liyuen-phoenix, china-way-restaurant-chandler, szechuan-chinese-glendale | Websites do not respond. The website field may be dead; not changed. |
| ikkyu-tucson | The domain shows a hosting "coming soon" page. |
| autumn-court-chinese-restaurant-phoenix | Takeout runs 9am to midnight and the dining room 3pm to 10pm; a closing time of midnight may break the open-now logic, so hours were left out. |
| china-chili-phoenix, 85c-bakery-cafe-arrowhead-glendale, asian-cafe-express-mesa, best-hong-kong-dining-mesa, big-bowl-restaurant-mesa, golden-gate-chinese-restaurant-mesa, jun-dynasty-tucson, new-asia-chinese-restaurant-tucson, taiwan-mama-deer-valley-phoenix, tasty-pot-mesa | Sites read fine, but no hours could be found in the page text (some may show hours in images or widgets). |
