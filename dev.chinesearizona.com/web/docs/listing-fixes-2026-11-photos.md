# Listing fixes: remove borrowed photos (issue #551)

Reader run-through 2026-11-29, finding 8: listings hotlink photos from another directory's image servers, news sites and Yahoo. We have no licence for them, they can disappear or be blocked at any time, and Daiso Japan's photo is already broken.

Data only, no code. Production: CEO applies after review.

- `listing-fixes-2026-11-photos.sql`: clears every photo URL on these hosts from `hero_image` and `gallery`, keeping the order of the photos that stay. It is limited to the 145 listing ids read from production on 2026-11-29, so it cannot touch a row added later. One transaction; running it twice changes nothing.
- `listing-fixes-2026-11-photos-restore.sql`: one block per listing with its id, slug, status and every removed URL, then an update that puts back the exact `hero_image` and `gallery`. Each update runs only if the row still looks as the removal left it, so it never overwrites a photo an owner adds later.

Owners' own uploads, photos from the business's own website and photos on any other host are not touched.

## Counts (production, read 2026-11-29)

| Host | What it is | URLs | as hero | in gallery | Listings | Public listings |
|---|---|---|---|---|---|---|
| cdn6.localdatacdn.com | another directory's image server | 289 | 107 | 182 | 107 | 87 |
| cdn7 to cdn10.localdatacdn.com | the same directory's other image servers | 25 | 24 | 1 | 24 | 11 |
| cdn2.usarestaurants.info | a restaurant directory | 26 | 6 | 20 | 6 | 4 |
| www.azcentral.com | Arizona Republic news photos | 20 | 4 | 16 | 4 | 3 |
| s.yimg.com | Yahoo | 4 | 4 | 0 | 4 | 3 |
| **Total** | | **364** | 145 | 219 | **145** | **108** |

A listing can only count once in the total; no listing had photos from two of these hosts.

The run-through counted cdn6 only. The cdn7 to cdn10 servers belong to the same directory and carry the same problem, so they are in the file; that is 25 URLs on 24 listings (11 public). If you want cdn6 only, drop the second host from the pattern.

After the removal, 140 of the 145 listings (103 public) have no photo and show the page without a picture. Five keep photos from other hosts:

| Listing | Photos kept |
|---|---|
| `beijing-chinese-food-chandler` | 6 from beijingchandleraz.com (its own site) |
| `big-wa-chinese-tempe` | 6 from bigwatempe.com (its own site) |
| `big-bowl-restaurant-mesa` | 5 from sitecdn.restaurant888.com and 1 from img.us980.com (its website builder) |
| `mayflower-chinese-cuisine-chandler` | 1 from img1.wsimg.com (GoDaddy site builder) |
| `ba-dar-tucson` | 3 from lh3.googleusercontent.com (see below) |

## Staged on dev (2026-11-29)

Dev holds the same 145 listing ids with the same photos. The removal changed 145 rows and left none on these hosts; all 145 rows then matched the restore file's guards. One restore block (`big-wa-chinese-tempe`) was run on dev and put the photo back, then the removal was run again for that row. `/zh/business/daiso-japan-chandler` on dev returns 200 without the broken photo.

## Other hosts not in this file (your call)

These also look like photos from somewhere other than the business itself. They were not in the brief, so they are untouched:

| Host | What it seems to be | URLs | Public listings |
|---|---|---|---|
| whatnow.com | news site | 7 | dong-feng-seafood-city-mesa |
| fnb.com-photos.com | unclear | 6 | little-dragon-chinese-restaurant-phoenix, autumn-moon-chinese-buffet-mesa |
| lh3.googleusercontent.com | Google (Maps photo or similar) | 3 | ba-dar-tucson |
| assets.simpleviewinc.com | tourism-site platform | 3 | boba-and-brew-tea-house-chandler |
| s3-media0.fl.yelpcdn.com | Yelp | 3 | 9-spa-tucson, parrot-nation-peoria |
| www.phoenixnewtimes.com | news site | 3 | bao-chow-tempe, china-village-phoenix |
| tb-static.uber.com | Uber Eats | 3 | chili-rush-mesa |
| ewscripps.brightspotcdn.com | TV news | 3 | none public |
| spareviewmag.com | magazine | 2 | heads-up-spa-mesa |
| azcompanydb.com | business directory | 2 | jax-and-ko-international-mesa, wong-insurance-agency-mesa |
| img77.uenicdn.com | directory site builder | 1 | great-village-chinese-restaurant-tucson |
| encrypted-tbn0.gstatic.com | Google image-search thumbnail | 1 | jag-s-billiards-mesa |
| linktr.ee | Linktree | 1 | jina-s-salon-mesa |
| media-cdn.localstylist.com | directory | 1 | beauty-bar-peoria |
| i.gyazo.com | screenshot host | 1 | yu-tian-xia-hot-pot-mesa |

The same file shape can take any of these hosts if you want them removed too.
