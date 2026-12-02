# Listings batch D (issue #632)

Follows batch C (#617, applied 2026-12-01: 202 public listings, 2 bare). Data only. **CEO applies after review.**

## Files

| File | What |
|---|---|
| `listing-fixes-2026-12-batch-d.sql` | 5 guarded updates in one transaction; each statement stands alone. |
| `listing-fixes-2026-12-batch-d-rollback.sql` | Writes back the values read on 2026-12-01. |
| `listing-fixes-2026-12-batch-d-verify.sql` | Read-only. **Expected result: `listings = 5`, `listings_match = 5`, `mismatched` empty.** Checks the new aliases, an md5 of each changed eHotPot text field, and the supermarkets' category, tags (md5) and alias. |

Every file is under 8 KB. Staged on dev 2026-12-01: verify returned 5 / 5 / empty. On dev, searching 補習 or "test prep" finds AZ Hope Chinese School. The rollback was dry-run on dev inside a discarded transaction and restored every changed value exactly.

## 1. Search aliases

| Listing | Aliases added | Why |
|---|---|---|
| `wong-insurance-agency-mesa` | accounting, 會計, bookkeeping, 記帳 | Its listing says it also offers accounting and bookkeeping (Mekong Plaza directory: "They also offer accounting and bookkeeping services"). |
| `az-hope-chinese-school-chandler` | test prep, 補習 | Its description lists math and test-prep courses (the school's own website). |

## 2. Hot pot descriptions

| Listing | Change | Source |
|---|---|---|
| `ehotpot-tucson` | New Chinese short and long descriptions; English rewritten to the same facts, with a source line. **No Chinese name**: none appears on its pages. | eHotPot's own site, read through the search index because the site refuses automated reads (403); this is the same way Next Weekly pages are handled. Page titles: "Best Chinese & Taiwanese Hot Pot in Tucson AZ" (home), spicy mala, seafood and curry hot pot pages, "Taiwanese Street Food" and "Rice Dishes" menu pages. The About Us page lists appetizers, noodle soups, shaved ice desserts and specialty beverages, at 243 E Speedway Blvd, Suite 141. |
| `yu-tian-xia-hot-pot-mesa` | **Not changed.** | No page of its own to write from. The domain in its record (azhotpot.com) now serves a gambling spam site. The only other source found is a Menupix listing. Directories and a delivery storefront put Saigon Jade at the same address (1948 W Broadway Rd; see batch C), so it may have closed or been replaced, but there is no closure proof. It has a phone, so the batch C hide rule does not apply. Your call. |

Restaurant language fields are not changed (eHotPot records no language; the page's "Bilingual" badge is based on the languages field, so nothing shows).

## 3. Supermarkets from Dining to Shopping

Same as Lee Lee in #617: category Dining → Shopping, the "Dining and food stop / 餐飲美食" tag becomes "Shopping and retail stop / 購物零售", and `shopping` is added to search aliases.

| Listing | Guard |
|---|---|
| `99-ranch-market-chandler` | Still in Dining with the old tags |
| `mekong-supermarket-mesa` | Still in Dining with the old tags |

## 4. Professional listings that record English only

After batch C, the live medical, real-estate and legal-finance listings recording English only are the 1 real-estate and 4 legal-finance listings below. The 3 medical ones from #628 (Beijing Acupuncture, Hi-Tech Dentistry, YJP Spine) were hidden in batch C. **None has a stated Chinese language on its own page, so all 5 stay English-only. No change.**

| Listing | What was checked (2026-12-01) | Result |
|---|---|---|
| `axia-senior-insurance-advisors-chandler` | axiasiadvisors.com: home, /about, /services, /gallery-1, /book-a-consultation | No language stated. |
| `p-and-y-insurance-mesa` | pyinsurance.com (one page) | No language stated. A search of Next Weekly (亞利桑那州壹週報) found no ad for it. |
| `wong-insurance-agency-mesa` | No website. Mekong Plaza directory entry | No language stated. A search of Next Weekly found no ad for it. |
| `fu-jing-funding-llc-mesa` | No website. Mekong Plaza directory entry | No language stated. A search of Next Weekly found no ad for it. |
| `asian-real-estate-association-of-america-greater-phoenix-phoenix` | areaagreaterphoenix.org: home, /about-leadership, /board-of-directors-2026/, /presidents-letter/ | It is an association serving AAPI communities; no language stated. |
