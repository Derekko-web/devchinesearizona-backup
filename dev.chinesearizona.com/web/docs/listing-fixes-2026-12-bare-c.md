# Bare listings, batch C (issue #617)

Follows batch B (#605, applied 2026-12-01: 238 public listings, 38 bare). Data only. **CEO applies after review.**

## Files

| File | What |
|---|---|
| `listing-fixes-2026-12-bare-c-hide.sql` | 33 listings hidden until confirmed (`status = 'suppressed'`): 17 dining, 8 shopping, 8 beauty-wellness. |
| `listing-fixes-2026-12-bare-c-hide-medical.sql` | 3 medical listings, same rule. **Separate so you can skip it**: the assignment named dining, shopping, beauty-wellness and local-services. |
| `listing-fixes-2026-12-bare-c-small-fixes.sql` | China Chili's dead gallery link; Lee Lee's three stores move from Dining to Shopping. Each statement stands alone. |
| `…-rollback.sql` for each | Write back the values read on 2026-12-01. |
| `listing-fixes-2026-12-bare-c-verify.sql` | Read-only. **Expected result after all three files: `hidden = 33`, `hidden_medical = 3`, `fixed = 4`, `fixed_match = 4`, `mismatched` empty.** If the medical file is skipped, `hidden_medical = 0`. |

Every file is under 8 KB. Both hide files only touch a row that is still live, unclaimed, not sponsored, and still has no phone, website, hours or Chinese text. Staged on dev 2026-12-01: the verify query returned 33 / 3 / 4 / 4 / empty, hidden pages return 404, and the Lee Lee Chandler page shows 購物零售.

Counts after production apply (expected): public listings 238 → 205 (202 with the medical file); bare public listings 38 → 5 (2 with the medical file: Bido Cafe and Teso Life).

## Rule

CEO, 2026-12-01: a public listing with no phone and no website that cannot be confirmed at its address from two independent current sources, or one first-party source such as the plaza's own directory, is hidden until confirmed. Directory and aggregator pages (MapQuest, Birdeye, Fresha, Atly, BBB category pages, gift-card sites, Willyou) do not count. Search snippets of leasing listings on LoopNet and the City of Mesa's LoopLink name a few Dobson Square tenants (Tara Thai 2go, The Street), but the listings are undated, so they do not count as current.

## Sources checked

| Plaza | What was read | Result |
|---|---|---|
| Mekong Plaza | https://mekongplaza.com/stores-1, read entry by entry 2026-12-01 (re-fetched the same day: same page) | AA Ozzy Bakery, Binh Duong Quan, Deer Garden Signature, Xian Fusing Cafe, Huế Gourmet, Artistic Dragon Jeweler and Hi-Tech Dentistry are not in it |
| Dobson Square | Web search for each business; LoopNet and LoopLink leasing listings | Directory or aggregator pages only |
| Three Fountains Plaza | Web search for each business; LoopNet and LoopLink leasing listings | Directory or aggregator pages only |
| Peoria Lee Lee center | Web search for each business; a sale report names only Lee Lee as a tenant | Directory or aggregator pages only |
| Chandler Ranch | Web search; City of Chandler and NewQuest press on the centre (2021-2022) | Neither Boba & Brew nor Kisses Nails is named |
| Medical | NPI registry (https://npiregistry.cms.hhs.gov/) | See the medical table |

Batch B's searches for the dining listings (only directory or aggregator sources) still hold; they were not repeated.

## Hidden (33): recheck list

What brings a listing back: its own website or its own social page showing the address, or two independent current sources that are not directories (for example a news report), or, inside Mekong Plaza, an entry in the plaza's own directory.

| Listing | Category | Why hidden | Recheck |
|---|---|---|---|
| `aa-ozzy-bakery-mesa` | Dining | Not in the Mekong directory | Mekong directory |
| `binh-duong-quan-mesa` | Dining | Not in the Mekong directory | Mekong directory |
| `deer-garden-signature-mesa` | Dining | Not in the Mekong directory | Mekong directory |
| `xian-fusing-cafe-mesa` | Dining | Not in the Mekong directory | Mekong directory |
| `hue-gourmet-mesa` | Dining | Not in the Mekong directory, which is current. Its own site (huegourmet.netlify.app, undated) still lists Ste 126, but a directory review says "Previously Hue Gourmet" | Mekong directory, or a dated post on its own site |
| `artistic-dragon-jeweler-mesa` | Shopping | Not in the Mekong directory; one aggregator page only | Mekong directory |
| `saketini-mesa` | Dining | 1120 S Dobson Rd is for sale as a "former Sushi/Japanese/Karaoke bar and restaurant" (LoopNet, January 2026) | Own page showing it open |
| `dong-feng-seafood-city-mesa` | Dining | Directory pages only | Own page or two current sources |
| `the-street-mesa` | Dining | Directory pages and an undated leasing listing | Own page or two current sources |
| `tara-thai-2go-mesa` | Dining | Directory pages and an undated leasing listing | Own page or two current sources |
| `friggin-jerk-beef-jerky-mesa` | Shopping | No source found | Own page or two current sources |
| `jax-and-ko-international-mesa` | Shopping | No source found | Own page or two current sources |
| `the-art-gallery-mesa` | Shopping | No source found | Own page or two current sources |
| `comfort-foot-and-body-massage-mesa` | Beauty | Fresha and Birdeye pages only | Own page or two current sources |
| `jina-s-salon-mesa` | Beauty | One aggregator page; another salon (Teazers) is listed at the same address | Own page or two current sources |
| `teazers-hair-salon-mesa` | Beauty | Fresha pages only | Own page or two current sources |
| `saigon-jade-mesa` | Dining | Directories and its delivery storefront put it at 1948 W Broadway Rd, not 1316 S Longmore | A non-directory source for the current address, then list it there |
| `gangnam-bbq-mesa` | Dining | Directory pages only | Own page or two current sources |
| `yz-s-ktv-karaoke-cafe-mesa` | Dining | Directory pages only | Own page or two current sources |
| `jag-s-billiards-mesa` | Dining | Not confirmed | Own page or two current sources |
| `diamond-national-mesa` | Shopping | The only Diamond National found is a Scottsdale jeweler | Own page placing it on Longmore |
| `racing-collectibles-mesa` | Shopping | No source found | Own page or two current sources |
| `da-pan-mesa` | Dining | Directory pages only | Own page or two current sources |
| `snowtime-mesa` | Dining | Only a 2020 opening report (inside H Mart) | A current source |
| `bomboba-peoria` | Dining | Directory pages only | Own page or two current sources |
| `beauty-bar-peoria` | Beauty | Unclaimed Birdeye page and Atly only | Own page or two current sources |
| `nail-supply-peoria` | Beauty | Gift-card page only | Own page or two current sources |
| `steven-crazy-nails-peoria` | Beauty | Gift-card page only | Own page or two current sources |
| `ocean-jewelers-peoria` | Shopping | MapQuest and unclaimed Birdeye pages only | Own page or two current sources |
| `parrot-nation-peoria` | Shopping | No source found | Own page or two current sources |
| `boba-and-brew-tea-house-chandler` | Dining | Not confirmed | Own page or two current sources |
| `kisses-nails-chandler` | Beauty | Fresha pages only | Own page or two current sources |
| `9-spa-tucson` | Beauty | One directory page, no address | Own page or two current sources |

## Medical (3, separate file)

| Listing | Why | Recheck |
|---|---|---|
| `beijing-acupuncture-and-health-center-mesa` | No source found; no NPI match | Own page or a current licence record at 1116 S Dobson Rd |
| `hi-tech-dentistry-mesa` | Not in the Mekong directory; the practice's NPI record (66 S Dobson Rd Ste 144) was last updated in 2011; directories disagree on the phone (480-962-1550 vs 480-969-1550) | Own page or a current record |
| `yjp-spine-center-mesa` | NPI record (last updated November 2020) has Glendale as the main office and 1116 S Dobson Rd Ste 126 as a second location | Own page confirming the Mesa office |

## Not hidden

| Listing | Why |
|---|---|
| `teso-life-chandler` | Has a website, so the rule does not apply. Teso Life's store list loads from `dashboard.teso.life`, which did not respond; no other source places a Teso Life at Chandler Ranch (the only Arizona Teso Life found in search is a planned store in Glendale). Worth rechecking. |
| `bido-cafe` | Untouched, as asked. Its page already returns 404 on the live site. |
| 31 listings with no phone and no website that are not bare | All confirmed in batches A and B by the Mekong directory or by news reports (for example Daruma, Tipsy Chicken, Ramen Hood). No change. |

## Small fixes

| Listing | Change | Evidence |
|---|---|---|
| `china-chili-phoenix` | Gallery emptied. Its only entry was the hero picture's address with `/:` added | `…/blob-456f776.png/:` returns 404; the hero picture `…/blob-456f776.png` returns 200, so the hero stays |
| `lee-lee-oriental-supermarket-chandler`, `-peoria`, `-tucson` | Category Dining → Shopping (there is no grocery category); tag "Dining and food stop / 餐飲美食" → "Shopping and retail stop / 購物零售"; search alias `shopping` added | Lee Lee is a supermarket (its own site, leeleesupermarket.com) |

**Not moved, your call:** `99-ranch-market-chandler` and `mekong-supermarket-mesa` are supermarkets that also sit under Dining.

**Not done: ZhengXin's Chinese name.** The chain's US site (zhengxinca.com, "Zhengxin Chicken Steak USA") shows a "Just a moment..." bot check, so it was not read. Search snippets of it show 正新 only inside menu item names (正新鸡排堡, 正新排骨串), and its location list names Milpitas and San Francisco, not Mesa. That does not prove the brand name or that the Mesa store belongs to that chain.
