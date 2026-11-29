# Listing professions (round 5, issue #534)

Growth is adding `businesses.profession` (text, nullable, one value per listing). Allowed values: physician, dentist, acupuncture, mental-health, attorney, accountant, insurance, financial-advisor, mortgage, realtor, language-school, tutor, contractor. The value is left empty when the listing's own data does not make the profession certain.

The column does not exist yet, so the batch SQL does not set it. Each batch gets a separate file named `listing-expansion-2026-11-batch<N>-profession.sql` with only slug and profession, to **apply after the profession migration**, plus a rollback.

## Batch 5a (PR #535)

File: `listing-expansion-2026-11-batch5a-profession.sql` (rollback: `-batch5a-profession-rollback.sql`). Apply after batch 5a is in the table and the migration has run.

| Slug | Profession | Why it is certain |
|---|---|---|
| `dr-win-realty-phoenix` | realtor | Real estate brokerage; its site names David Zhao as designated broker |
| `ping-wei-dr-win-realty-phoenix` | realtor | Team page: "Vice President / Associate Broker"; profile says "licensed Real Estate Broker, Realtor" |
| `zongfu-li-dr-win-realty-phoenix` | realtor | Team page: "Vice President / Associate Broker"; profile says "licensed real estate broker in Arizona" |
| `chengying-mahathongdy-dr-win-realty-phoenix` | realtor | Team page: "Realtor®" |
| `coco-xu-dr-win-realty-phoenix` | realtor | Team page: "Realtor®" |
| `ming-trang-dr-win-realty-phoenix` | realtor | Team page: "Realtor®" |
| `yan-gonzales-dr-win-realty-phoenix` | realtor | Team page: "Realtor®" |
| `swee-ng-realtor-gilbert` | realtor | Own site: holds an Arizona real estate licence and works full time as an agent |

Sources: https://www.drwinrealty.com/team/ and https://www.sweephoenixazhomes.com/phoenix-az-chinese-realtor/, checked 2026-11-29.
