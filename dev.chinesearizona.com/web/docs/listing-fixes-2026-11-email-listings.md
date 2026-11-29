# Listing fixes: businesses in the first sales emails (issue #547)

The first sales emails go out on Friday 2026-12-04 and link to these listing pages. The reader run-through on 2026-11-29 (findings 6 and 9) found faults on some of them. Each page was checked on 2026-11-29 against the business's own site or official profile for phone, website, hours, address rule, English and Traditional Chinese descriptions and languages.

Data only, no code. SQL: `listing-fixes-2026-11-email-listings.sql`. Rollback: `listing-fixes-2026-11-email-listings-rollback.sql`, which writes back the production values read on 2026-11-29. Applied to dev on 2026-11-29 (7 rows changed). Production: CEO applies after review.

## Not listed, so nothing to fix

Great Wall Chinese Medicine and ACCHM (Dr. Feng Zhang) have no listing. Their emails ask whether they see patients in Chinese before we list them, because neither site names a language. A listing waits for their answer.

## Changes (7 listings)

| Listing | Fault found | Source | Change |
|---|---|---|---|
| `hedy-li-phoenix` | Description says Chinese-speaking, languages row says English only. Copy used she/her; the site uses no pronouns. The 3 tags had no Chinese, so Chinese pages showed English. The description's "guidance on market trends" is not on the site today. | https://hedylirealtor.com/ : title "Chinese-Speaking Realtor in Phoenix Metro Area", heading "Chinese Realtor Phoenix Metro", "Specializing in Investment Real Estate for Out-of-State Investors. Helping buyers and sellers succeed for over 16 years", phone 626 235-2358, hedyli10@gmail.com. No dialect named, no office address. | `languages` {English, Chinese} (the rule for "Chinese" without a dialect; the page now agrees with itself). New pronoun-free copy in both languages from the site's words. Tags get Chinese text. 4 search aliases added. City only, as before. |
| `eastern-art-academy-phoenix` | Tags in Simplified Chinese (凤凰之春, 华人春晚, 艺术教育, 新东方中文艺术学院, 美中艺术教育交流), stored in the English field. The aliases were converted on 2026-11-27, the tags were missed. | Tag meaning from the existing description. City: the site's footer gives 3029 N Alma School Rd, Suite 225, Chandler, AZ 85224 (checked 2026-11-27; the site refused automated reads on 2026-11-29, so it was not re-read). | Tags now Traditional Chinese with English: 鳳凰之春 / Phoenix Spring gala, 華人春晚 / Chinese New Year gala, 藝術教育 / Arts education, 美中藝術教育交流 / US-China arts and education exchange. The tag that repeated the school's own name is dropped. City stays Chandler. **Slug not changed.** |
| `tak-sun-comparion-insurance-chandler` | No hours. | Comparion agent page: Monday to Friday 8:30am to 5pm, evenings by appointment, Saturday and Sunday closed. Phone (480) 209-6015 and address match. | Hours added. One sentence added to each description about evening appointments. |
| `apex-dental-care-gilbert` | Hours were in the description but not in the hours field. | https://apexdentalcare.com/ "Hours of Operation": Mon 7am-6pm, Tue 10am-6pm, Wed and Thu 7am-5pm, Fri 10am-1pm, Sat and Sun closed. | Hours added. |
| `wiser-counseling-anna-liu-scottsdale` | No phone, so the page had no Call button. | Anna Liu's Psychology Today profile (self-managed): "(602) 666-9671", "Call me today for a free consultation", "free 15 minute consultation", "Available both in-person and online", Zoom sessions. Address matches NPI 1992081186. | Phone (602) 666-9671 added; one sentence added to each description. Note for review: this is the number on the Psychology Today profile, which is a number Psychology Today assigns and forwards. The NPI registry lists 310-893-4455 (a California number), which was not used. wisercounseling.com is a different practice in Philadelphia. |
| `dr-win-realty-phoenix` | No email. | https://www.drwinrealty.com/contact/ : drwinrealty@gmail.com, (480) 248-4618, 2345 E Thomas Rd, Suite 400. | Email added. |
| `swee-ng-realtor-gilbert` | No email. | Swee Ng's own site: sweeng.re@gmail.com, 480.721.6253. The site also gives 2680 S Val Vista Dr #101, Gilbert; no second source, so the page keeps city only. | Email added. |

## Checked, no change needed (5 listings)

| Listing | Checked |
|---|---|
| `cpa-worldwide-tax-service-chandler` | Site: (602) 515-6588, olivercpaea@gmail.com, 2045 N Dobson Rd, Suite 1, Chandler. No hours published. |
| `lin-rawlinson-cpa-chandler` | Site: (480) 570-7639, lin@lincpatax.com, 2450 S Arizona Ave, Chandler. No hours published. |
| `jill-yen-roi-properties-phoenix` | R.O.I. profile: "Sr. Vice President - Commercial Division", 425-269-9264, office 3333 E Camelback Rd #252, "Fluent in Mandarin Chinese". The profile uses she/her, so the copy keeps them. |
| `christy-crouse-scottsdale` | Own site: "Real Estate Agent - Speaks Chinese", (480) 332-5925. Office, years and license from the RE/MAX profile recorded in batch 1; not re-read. |
| `grace-chen-cpa-tempe` | No website. Facts come from the firm's Next Weekly ad recorded in batch 4; that site refuses automated reads, so it was not re-read. |

Every one of the 12 listed pages has a phone, an English and a Traditional Chinese description, and an address that follows the rule (an office address, or city only for Hedy Li and Swee Ng).

## Also noticed

The `profession` column now exists on production, and all 8 batch 5a rows already hold `realtor` there (checked 2026-11-29), so the batch 5a profession file has nothing left to do on production.
