# Listing fixes: basics batch 1 (issue #568)

Reader run-through 2026-11-29, finding 6: of 261 public listings only 10 have hours, 93 have no phone, website or email, and 149 have no Chinese description. Order: medical, real estate, legal and finance, then dining.

Data only, no code. SQL: `listing-fixes-2026-11-basics-batch1.sql` (13 guarded updates, one transaction). Rollback: `listing-fixes-2026-11-basics-batch1-rollback.sql` (production values read on 2026-11-29). Applied to dev on 2026-11-29: 13 rows changed. Production: CEO applies after review.

## Where the priority categories stand (production, 2026-11-29)

| Category | Public | No Chinese description | No phone, website or email | No phone | No hours |
|---|---|---|---|---|---|
| Medical | 38 | 3 | 3 | 11 | 38 |
| Real estate | 17 | 0 | 0 | 1 | 17 |
| Legal and finance | 17 | 3 | 3 | 3 | 17 |
| Education | 8 | 2 | 0 | 3 | 8 |
| Faith and community | 3 | 3 | 0 | 0 | 3 |
| Dining | 144 | 104 | 57 | 59 | 134 |

Medical, real estate, and legal and finance are mostly complete already. What they lack is hours, and their official sources rarely publish any. The Banner Health doctor page I checked has no hours field; 17 listings use Banner pages. The 4 HonorHealth pages were not checked in this batch. Realtors, advisers and CPAs rarely post hours. Wiser Counseling and the hours for Tak Sun and Apex Dental Care are in PR #550. So this batch is 13 rows, not 25. Dining comes next.

## Changes (13 listings)

| Listing | Change | Source |
|---|---|---|
| `angela-liu-lpc-gilbert` | Phone (480) 630-4286 | Own Psychology Today profile |
| `june-lin-lee-lmft-tempe` | Phone (928) 267-6209 | Own Psychology Today profile |
| `kuo-yi-chung-phd-mesa` | Phone (480) 646-3296 | Own Psychology Today profile |
| `michelle-fowler-lpc-mesa` | Phone (480) 470-3049 | Own Psychology Today profile |
| `petty-go-lamft-glendale` | Phone (623) 288-3729 | Own Psychology Today profile |
| `shiru-zhou-lpc-scottsdale` | Phone (520) 650-7660 | Own Psychology Today profile |
| `wen-chien-lin-lpc-tempe` | Phone (480) 485-5996 | Own Psychology Today profile |
| `first-chinese-baptist-church-phoenix` | Address cleaned (it held page text: "60 years. More About OUr History get in touch Address…"); Chinese name 鳳凰城第一華人浸信會 (the site's 凤凰城第一华人浸信会 in Traditional); new English description (the old one was "We invite you to worship with us…") and a first Chinese description | https://www.fcbcphx.org/ : 4910 E. Earll Drive, (602) 955-3114, English service 9:30am, Mandarin service 11am, livestream, "the oldest Chinese church in the Valley", "over the last 60 years" |
| `gilbert-chinese-church-gilbert` | New address 5120 S Greenfield Rd (the site: "NEW … Formerly 21012 S Greenfield Rd"); email admin@azgcc.org as on the site; new English and first Chinese description | https://azgcc.org/ : address, 480-280-3277, Admin@azgcc.org, Chinese service 11am, English service 9:30am, ministries |
| `p-and-y-insurance-mesa` | Website added (the listing had no contact at all); suite added to the address; first descriptions in both languages. No phone: the site has none. Languages stay English (the site names no other) | https://pyinsurance.com/ and /contact : 1116 S. Dobson Rd., Suite #131, Mesa; service list |
| `chinese-linguistic-school-of-phoenix-mesa` | `Traditional Chinese` removed from languages | It is a writing system, not a spoken language, and the page showed it untranslated. Mandarin stays. |
| `contemporary-chinese-school-of-arizona-tempe` | Same | Same |
| `phoenix-chinese-center-glendale` | Same | Same |

The 7 therapist phones are numbers that Psychology Today assigns and forwards to each therapist, the same kind as Wiser Counseling's in PR #550. If you strike that one, strike these too.

## Checked, nothing added

| Listing | Why |
|---|---|
| `hi-tech-dentistry-mesa` | The domain directories give (hitechdentistry.com) is parked. Directories disagree on the phone. |
| `wong-insurance-agency-mesa` | No own site found. The address's agency is a different one (Globalgreen Insurance Agency, Nationwide). |
| `beijing-acupuncture-and-health-center-mesa` | No own site or official record found. |
| `fu-jing-funding-llc-mesa` | No own site or official record found. |
| `yjp-spine-center-mesa` | No own site found. The photo on the listing comes from desertspineandsports.com, which does not mention YJP or Mesa. |
| `tucson-christian-mandarin-church-tucson` | Its site refused automated reads. |
| `phoenix-chinese-center-glendale` (description) | Its site did not respond. |
| `asian-real-estate-association-of-america-greater-phoenix-phoenix` | The site lists no phone. Email is already on the listing. |

The first five came in with plaza imports and have no contact method at all. If they stay unverifiable, hiding them would be better than showing pages with nothing to act on.
