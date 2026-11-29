# Listing fixes: odd facts on public pages (issue #559)

Reader run-through 2026-11-29, finding 9. Data only, no code. SQL: `listing-fixes-2026-11-odd-facts.sql`. Rollback: `listing-fixes-2026-11-odd-facts-rollback.sql` (puts back the statuses and every changed tag list as read from production on 2026-11-29). Production: CEO applies after review.

## 1. Asian American Journalists Association at ASU: suppressed

The whole description was "Cronkite". The listing's only source is the Cronkite School's student clubs page (https://cronkite.asu.edu/students/student-clubs-organizations). On 2026-11-29 that page lists 16 groups, including the Black, Hispanic and LGBTQ+ journalist associations, but not AAJA. Nothing confirms the club is active and the listing has no contact details, so it goes off the public site the same way as the chains (`status = 'suppressed'`) instead of getting a new description. It can come back if the club shows up again.

## 2. Chains: 15 rows suppressed, the same way as Panda Express

Same rule as the 47 chains suppressed on 2026-11-27: a national or regional chain with no Chinese-language service on record. All 15 have `languages = {English}`, came from plaza directory imports, and none is claimed or sponsored (the SQL also checks this).

| Slug | Chain |
|---|---|
| `daiso-japan-chandler` | Daiso, Japanese variety store |
| `daiso-japan-mesa` | Daiso, Japanese variety store |
| `h-mart-mesa` | H Mart, Korean supermarket |
| `paris-baguette-mesa` | Paris Baguette, Korean bakery |
| `bbq-chicken-chandler` | bb.q Chicken, Korean fried chicken |
| `bbq-chiecken-mesa` | bb.q Chicken, Korean fried chicken (name misspelled in the import) |
| `gen-korean-bbq-chandler` | Gen Korean BBQ House |
| `somisomi-chandler` | SomiSomi, Korean soft serve |
| `two-hands-mesa` | Two Hands, Korean corn dogs |
| `snowy-village-mesa` | Snowy Village, Korean desserts |
| `kura-sushi-chandler` | Kura Revolving Sushi Bar, Japanese |
| `lee-s-sandwiches-chandler` | Lee's Sandwiches, Vietnamese |
| `bambu-dessert-drink-chandler` | Bambu, Vietnamese drinks |
| `kickin-crab-mesa` | Kickin' Crab, Cajun seafood |
| `name-brand-exchange-mesa` | Name Brand Exchange, Arizona resale stores |

### Left public, your call

These are chains too, but Chinese or Taiwanese brands that Chinese-speaking readers look for by name. Kept public:

| Slug | Brand |
|---|---|
| `99-ranch-market-chandler` | 99 Ranch Market, Taiwanese-American Chinese supermarket |
| `85-degrees-chandler`, `85c-bakery-cafe-arrowhead-glendale` | 85°C Bakery Cafe, Taiwanese |
| `meet-fresh-chandler`, `meet-fresh-mesa` | Meet Fresh, Taiwanese desserts |
| `haidilao-mesa` | Haidilao, Chinese hot pot |
| `tasty-pot-mesa` | Tasty Pot, Taiwanese hot pot (Mandarin and Taiwanese on record) |
| `miniso-mesa` | MINISO, Chinese variety-store brand |
| `teso-life-chandler` | Teso Life, Asian variety store |

Also not chains but odd in a Chinese directory, from the same plaza imports: `ole-mexican-grill-tucson` (Mexican) and `jag-s-billiards-mesa` (a pool hall under Dining). Not changed.

## 3. English-only tags: Chinese versions added, keyword tags dropped

On production, 124 public listings had 267 tags with no Chinese text, so Chinese pages showed English. The page shows a tag's Chinese text when it has one.

- **Translated: 195 tags on public listings** (303 across all rows), from 22 English texts. Plaza names stay in English, because that is what the signs say; city names use the site's usual Chinese names.
- **Dropped: 33 tags on public listings.** They are a restaurant website's search keywords, not services, for example "tsing tao meza", "d & Y chinese menu", "AZ 85301 Chinese food for Pickup Order Chinese food for Pickup", "Best Chinese food for Pickup". The full list is in the SQL. Search aliases are not touched, so search still finds these restaurants.
- The 8 remaining English-only tags belong to Hedy Li and Eastern Art Academy, which PR #550 fixes. Tags on the 16 rows suppressed above are left as they are.
- Only tags with no Chinese text are touched; the order of tags is kept.

| English | Chinese |
|---|---|
| Dining and food stop | 餐飲美食 |
| Shopping and retail stop | 購物零售 |
| Beauty and wellness stop | 美容保健 |
| Finance and practical support | 財務與生活實務 |
| Health and medical support | 醫療保健 |
| Everyday local service | 日常在地服務 |
| Home and decor support | 居家與裝潢 |
| Phoenix / Glendale | 鳳凰城 / 格倫代爾 |
| Online Order / Restaurant | 線上點餐 / 餐廳 |
| Located in Mekong Plaza (and Dobson Square, Chandler Ranch, Mesa Main Marketplace / H Mart, Three Fountains Plaza) | 位於 Mekong Plaza (and so on) |
| Located in Peoria Lee Lee center | 位於皮奧里亞 Lee Lee 購物中心 |
| Located in Lee Lee Plaza Tucson | 位於土桑 Lee Lee Plaza |
| Located in Dobson Park Plaza Chandler | 位於錢德勒 Dobson Park Plaza |
| Near ... | 鄰近 ... |

## Staged on dev (2026-11-29)

All 16 rows are suppressed on dev; `/zh/business/daiso-japan-chandler` now returns 404. After the tag update, dev has no public tag without Chinese text (Hedy Li and Eastern Art Academy were already fixed there by #550). `/zh/business/coconut-jelly-king-mesa` shows 位於 Mekong Plaza.

## Counts after production apply (expected)

Public listings 261 → 245 (16 suppressed). Suppressed rows 48 → 64.
