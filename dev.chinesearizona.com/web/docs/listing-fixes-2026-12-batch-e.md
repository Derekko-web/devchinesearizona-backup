# Listings batch E (issue #639)

Follows batch D (#632). Data only. **CEO applies after review.**

## Files

| File | What |
|---|---|
| `listing-fixes-2026-12-batch-e-hours.sql` | Opening hours for 15 listings. Each update only touches a live listing that still has no hours. |
| `listing-fixes-2026-12-batch-e-hours-rollback.sql` | Clears only the hours this batch wrote (guarded on an md5 of each new value). |
| `listing-fixes-2026-12-batch-e-leftovers.sql` | TESO Life details; Yu Tian Xia alias removal. |
| `listing-fixes-2026-12-batch-e-leftovers-rollback.sql` | Writes back the values read on 2026-12-03. |
| `listing-fixes-2026-12-batch-e-verify.sql` | Read-only. **Expected result: `listings = 17`, `listings_match = 17`, `mismatched` empty.** md5 of each new hours value, the TESO Life fields, and the Yu Tian Xia alias. |

Every file is under 8 KB. Staged on dev 2026-12-03: verify returned 17 / 17 / empty, and the Jun Dynasty page on dev shows its new hours. The rollbacks were dry-run on dev inside a discarded transaction and restored every changed value exactly.

After apply, public listings with opening hours go from 36 to 51.

## 1. Opening hours (15 listings)

Hours come only from the business's own website or its own ordering page, read on 2026-12-03. Each source also shows the address we list, and none shows a closure or a move. Times are stored in 24-hour form, the same as existing listings. Where a source leaves a day out, that day is left blank, so the "open now" check treats it as unknown rather than closed.

| Listing | Hours stored | Source |
|---|---|---|
| `autumn-court-chinese-restaurant-phoenix` | Every day 09:00–00:00 | https://www.autumncourt.com/ : "Takeout and delivery run 9am to midnight, 365 days a year." The dining room is open 3pm–10pm; the stored hours are the takeout hours. |
| `jun-dynasty-tucson` | Tue–Sun 11:00–21:00; **Monday blank** | https://www.jundynasty.com/find-us : the page header says 11AM–9PM Monday–Sunday, but the hours block below says 11am–9pm Tuesday to Sunday. Only the days both agree on are stored. |
| `taiwan-mama-deer-valley-phoenix` | Mon closed; Tue–Sun 11:00–21:00 | https://ustaiwanmama.com/Locations/ : "Business Hours: 11 AM to 9 PM (Monday Close)" for the Deer Valley store. |
| `85-degrees-chandler` | Every day 08:00–21:00 | https://www.85cbakerycafe.com/location/ (store search): 85°C Chandler, 1912 W Chandler Blvd. |
| `85c-bakery-cafe-arrowhead-glendale` | Every day 08:00–20:00 | https://www.85cbakerycafe.com/location/ (store search): 85°C Arrowhead Ranch, 7280 W Bell Rd. |
| `old-town-taste-tempe` | Mon–Sat 11:30–15:00, 17:00–21:30, 22:00–00:30; Sun 11:30–15:00, 17:00–21:00 | Its own ordering page, linked from oldtowntaste.com: https://pos.chowbus.com/online-ordering/store/Old-Town-Taste/21198 . These are the ordering windows the page lists. |
| `original-cuisine-mesa` | Every day 11:30–00:30 | Its own ordering page, linked from ocmesa.com: https://pos.chowbus.com/online-ordering/store/14932 . Matches https://www.ocmesa.com/contact-4 ("We are open 11:30-00:30"). |
| `tofu-king-late-night-phoenix` | Mon–Sat 11:30–21:00; **Sunday blank** | https://www.tofukingphoenix.com/contact : "Mon - Sat: 11:30am - 9:00pm". Sunday is not mentioned. |
| `singing-pandas-asian-restaurant-bar-chandler` | Tue–Thu 11:00–20:30; Fri 11:00–21:00; Sat 11:30–21:00; Sun 11:30–20:30; **Monday blank** | https://www.singingpandaschandler.com/ (footer hours). Monday is not mentioned. |
| `ehotpot-tucson` | Mon closed; Tue–Fri 11:30–20:30; Sat–Sun 12:00–20:30 | https://www.ehotpot.com/ (Business Hours). |
| `cactiflower-phoenix` | Tue–Sat 12:00–20:00; Sun and Mon closed | https://www.cactiflower.com/about-3 : "Tue. - Fri. 12:00 PM ~ 8:00 PM, Sat. 12:00 PM ~ 8 PM, Closed on Sunday & Monday". |
| `dragon-flame-chinese-grill-tempe` | Mon–Sat 11:00–02:00; Sun 11:00–23:00 | https://www.dragonflame.us/ : "We are open: Monday-Saturday 11 am–2 am, Sunday 11 am–11 pm". |
| `asian-cafe-express-mesa` | Mon, Wed–Sat 11:00–21:00; Tue closed; Sun 11:00–20:30 | https://www.asiancafeexpress.com/find-us/ . The page also lists closures on Thanksgiving and Christmas Day. |
| `new-asia-chinese-restaurant-tucson` | Mon–Fri 11:00–20:30; Sat 12:00–20:30; Sun 15:00–20:30 | https://newasiatucson.com/ (Hours, expanded to the full week). |
| `chinese-combo-thai-tucson` | Wed closed; other days 11:00–20:00 | Its own ordering page, the website on the listing: https://chinesecombotucson.menufy.com/ (Business Hours; carryout orders stop at 7:20 PM). |

### Checked, not filled

| Listing | Why |
|---|---|
| `big-bowl-restaurant-mesa` | Site says "Opening hours: 11:00 AM ~ 09:30 PM" without naming any days. |
| `golden-gate-chinese-restaurant-mesa`, `best-hong-kong-dining-mesa` | Hours appear only in the site's hidden search-engine data, not on the page itself. Can be added if that counts as the site stating them. |
| `99-ranch-market-chandler` | Site refuses automated reads (403); search results give no store hours. |
| `meet-fresh-chandler`, `meet-fresh-mesa`, `teso-life-chandler` | The chain store lists give no hours. |
| `tasty-pot-mesa` | Chain site lists states only, with no store page. |
| `china-chili-phoenix`, `the-stone-kroean-tofu-house-mesa` | No hours on the site. |
| `dragon-express-mesa`, `china-jade-tempe`, `king-wong-chinese-food-phoenix`, `beijing-express-tempe`, `china-pasta-house-tucson`, `ming-gee-chinese-food-restaurant-glendale` | Site refuses automated reads (403). |
| `szechuan-chinese-glendale`, `liyuen-phoenix`, `ikkyu-tucson`, `china-way-restaurant-chandler` | The website on the listing no longer loads (the first three domains do not exist any more; China Way fails its secure connection). A dead site is not proof of closure, so these are for a recheck, not for hiding. |

The other dining and shopping listings without hours have no website on record.

### Propose to hide

None. No source showed a closure or a move.

## 2. Small leftovers

| Listing | Change | Evidence |
|---|---|---|
| `teso-life-chandler` | **Confirmed, stays public.** Name spelled the chain's way ("TESO Life"); website changed to the chain's store list; new English and Chinese descriptions replace the old text, which had a process sentence; aliases `TESO` and `特搜` added. Address left as the intersection we show. | TESO Group's own store list, https://www.teso-group.com/en/locations , filtered to Arizona: "TESO Life Chandler, 1880 W Chandler Blvd, Chandler, AZ 85224, (480) 292-8951". Its map point is at the northeast corner of Chandler Blvd and Dobson Rd, the corner on our listing. Description facts are from https://www.teso-group.com/en/teso-life . The old website (tesolife.com) now says its online shop is paused and points to the TESO Group site; its own store list is empty. `特搜` is the group's Chinese name on its own site (特搜集团). The street number and phone appear only on the chain's list, so they are not filled (two sources needed). No hours are published. |
| `yu-tian-xia-hot-pot-mesa` | Search alias `azhotpot.com` removed. | That domain now serves an unrelated gambling site (batch D). |
| `bido-cafe` | Not touched. | Claim pending with Derek. |
| Five English-only professional listings | **No change needed.** | All five already have a Traditional Chinese short description from earlier batches: `axia-senior-insurance-advisors-chandler`, `p-and-y-insurance-mesa`, `wong-insurance-agency-mesa`, `fu-jing-funding-llc-mesa`, `asian-real-estate-association-of-america-greater-phoenix-phoenix`. |

## Noticed, not changed

- **Jun Dynasty address:** the find-us page shows 2933 E Grant Rd (what we list), but the site's hidden data says 2939.
- **Meet Fresh Chandler address:** the chain's store list gives 1900 W Chandler Blvd #23&24 (Andersen Fiesta Shopping Center); we show "NEC of W Chandler Blvd & N Dobson Rd". Worth fixing once a second source agrees.
- **99 Ranch Chandler phone:** we list +1-928-938-8899, a northern Arizona area code. A search snippet of 99ranch.com gives the store as 1920 W Chandler Blvd. Worth a recheck.
- **Hours past midnight (site code, not data):** the "open now" check reads late-night hours against the day they end on. Dragon Flame (Saturday until 2am) shows closed at 1am on Sunday, and shows open at 1am on Monday although it closes at 11pm on Sunday. Old Town Taste's late window has the same effect early on Monday. The stored hours match the sources; the fix belongs in the code.
