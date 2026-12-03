# Listings batch F (issue #642)

Follows batch E (#639). Fixes wrong or doubtful facts noticed there. Data only, no hides. **CEO applies after review.**

## Files

| File | What |
|---|---|
| `listing-fixes-2026-12-batch-f.sql` | 6 guarded updates in one transaction; each statement stands alone. |
| `listing-fixes-2026-12-batch-f-rollback.sql` | Writes back the values read on 2026-12-03. |
| `listing-fixes-2026-12-batch-f-verify.sql` | Read-only. **Expected result: `listings = 6`, `listings_match = 6`, `mismatched` empty.** |

Every file is under 8 KB. Staged on dev 2026-12-03: verify returned 6 / 6 / empty. The rollback was dry-run on dev inside a discarded transaction and restored every changed value exactly.

After apply, public listings with opening hours go from 51 to 53.

## 1. Address and phone

All three stores are in the same center at the northeast corner of Chandler Blvd and Dobson Rd, which is what the listings showed before. They now get each store's street address.

| Listing | Change | Source |
|---|---|---|
| `99-ranch-market-chandler` | Address → 1920 W Chandler Blvd, Chandler, AZ 85224. **Phone not changed.** | 99 Ranch's own Chandler store page (https://www.99ranch.com/stores/promotions/1053), read through the search index: the site refuses automated reads (403), including an ordinary browser load. No store phone appears in any copy of their pages I could read, so the northern-Arizona number (+1-928-938-8899) stays and still needs a recheck. |
| `meet-fresh-chandler` | Address → 1900 W Chandler Blvd #23 & 24, Chandler, AZ 85224; phone (480) 597-8088 added (it had none). | Meet Fresh's own store list, https://meetfresh.us/stores/ (Arizona): "CHANDLER, Andersen Fiesta Shopping Center, 1900 W Chandler Blvd, #23&24, Chandler, AZ 85224, TEL: (480) 597-8088". The chain calls the center "Andersen Fiesta Shopping Center"; the listing's existing description calls it the 99 Ranch Market center, which the street numbers support. |
| `teso-life-chandler` | Address → 1880 W Chandler Blvd, Chandler, AZ 85224; phone (480) 292-8951 added (it had none). | TESO Group's own store list, https://www.teso-group.com/en/locations (Arizona): "TESO Life Chandler, 1880 W Chandler Blvd, Chandler, AZ 85224, (480) 292-8951". |

## 2. Opening hours

| Listing | Hours stored | Source |
|---|---|---|
| `mayflower-chinese-cuisine-chandler` | Mon closed; Tue–Thu and Sun 11:00–21:00; Fri–Sat 11:00–21:30 | https://mayflowerchandler.com/ (Business Hours): "Sunday, Tuesday - Thursday: 11:00 AM - 9:00 PM; Friday & Saturday: 11:00 AM - 9:30 PM; Monday CLOSED". Monday was stored as "00:00 - 00:00", which the site reads as open all day. The other days were already right. |
| `golden-gate-chinese-restaurant-mesa` | Mon–Thu 11:30–21:00; Fri–Sat 11:30–21:30; Sun 12:00–21:00 | The site's own structured data, https://goldengatechinese.biz/ (all seven days given, same address and phone as the listing). |
| `best-hong-kong-dining-mesa` | Mon–Thu 10:30–21:00; Fri–Sat 10:30–22:30; Sun 10:30–21:30 | The site's own structured data, https://besthongkongdining.com/ (all seven days given, same address and phone as the listing). |

## Not changed

- **Jun Dynasty:** address stays 2933 E Grant Rd, as its find-us page says.
- **Search aliases** for 99 Ranch, Meet Fresh and TESO Life still include the old corner address text. It still describes the location, so it is left alone.
- **99 Ranch descriptions** still say "Dining and food listing" and include a process sentence from before the move to Shopping. A rewrite needs a readable source from 99 Ranch; left for later.
- The four listings with dead websites wait for a later recheck, as asked.
