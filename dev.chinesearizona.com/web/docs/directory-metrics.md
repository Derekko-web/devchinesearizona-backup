# Directory activity and contact reporting

The owner dashboard at `/dashboard` shows the current Arizona month for managed listings. Staff can review those listing counts at `/admin#admin-leads` and the site breakdown at `/admin#admin-analytics`. The same paths under `/zh` show the Chinese interface.

## How to read the counts

| Measure | What counts |
| --- | --- |
| Searches | A visible first page of directory results with a query or a city, category, language or payment filter. The event records only whether a query was present and whether results were empty. Sorting alone and later pages do not count. Reloading that first page can count another view. |
| Empty rate | Empty first pages divided by all measured search and filter first pages. The dash means there were no measured searches. |
| Listing taps | A reader activates the link to open a listing. The detail page does not count a second event on arrival. |
| Call, Directions, Website | The listing is public and has the corresponding action. A button can count once per listing, network address and Arizona day across cards and detail pages. The nearest listing owns the tap. Menu and order links are excluded. People sharing a network can be counted together. |
| Saved inquiries | The inbox accepted the message. A failed validation, honeypot or failed insert contributes nothing. The staff inbox shows email notification status separately. |
| Tagged arrivals | Opening a recognized tagged link begins a 30-minute window in that tab. Reopening the same tags during the window counts once. A different valid pair starts a new window. Untagged activity has no known campaign. |

A tap shows interest. Completed calls, conversations, visits, purchases and unique people cannot be inferred from this report. Verify actual inquiries in the inbox. The owner counts come from `business_lead_counts`, scoped to the signed-in owner's listing IDs. The staff listing summary covers up to 100 displayed listings. The separate site breakdown counts eligible events from the start of measurement. Consent settings, blocked scripts or a failed metric write can make it lower than inbox totals. A database outage displays an unavailable notice.

## Sharing a campaign

Use a URL such as `https://chinesearizona.com/zh/business?utm_source=partner&utm_campaign=newcomers`. Replace the two labels with approved values.

- Sources include `wechat`, `newsletter`, `community`, `facebook`, `instagram`, `xiaohongshu`, `line`, `qr`, `partner`, `google` and `bing`.
- Campaigns include `directory`, `launch`, `newcomers`, `services`, `health`, `housing`, `education`, `dining`, `weekly`, `claim` and `new-year`.
- A source can stand alone. An unknown, repeated or incomplete pair clears the prior attribution. Never put a person's name, address or referral code in a campaign. Add new labels to both TypeScript and the database constraints before using them.

## Privacy and boundaries

Telemetry uses same-origin JSON POSTs with keepalive, no cookies and no referring URL. The daily counters accept only an action, locale, type of page, source and campaign. They contain no search words, full URLs, listing IDs, form text or visitor IDs. Attribution uses tab storage for the labels and expiration time. When storage is blocked it can continue during client-side navigation only. Separate operational records still contain the listing for a button tap and the contact details needed to answer a submitted inquiry.

The server stores a keyed digest scoped to listing, action and Arizona day for deduplication. In local PostgreSQL mode, configure a private, stable server-side `DIRECTORY_VISITOR_KEY` shared by workers. The ephemeral fallback cannot deduplicate across restarts or workers. The network address comes from the existing trusted proxy chain. Validate that ingress configuration before relying on counts. Rate limits and automation filtering reduce noise but cannot prove a human performed every action.

Collection runs only in production on the Arizona apex and www hosts with a matching HTTPS origin. It skips development, fixtures, snapshot mode, Playwright, recognized bots, prefetches, cross-site requests and browser privacy signals DNT and GPC. First-party click tracking skips account, admin, shop and advertising pages. Add `?directory_test=1` when manually checking links to exclude browser tracking for that tab. The `x-directory-test` header excludes synthetic requests from telemetry. Use isolated test services for write tests. An analytics opt-out still allows a real submitted form to reach the inbox.

Search words can remain in the address bar, browser history, shared search links or HTTP access logs. Manage access-log redaction separately. These counters have no advertising or payment role.

## Install and verify

Apply `supabase/migrations/20261226001746_directory_metrics.sql` through the normal database change process before enabling collection. It adds one private table and two service-only functions. The write atomically increments one Arizona-day bucket. The report groups month-to-date counts. A missing migration does not prevent navigation or undo a saved inquiry. Set `DIRECTORY_METRICS=off` to disable collection and the site breakdown. The matching SQL in `supabase/rollbacks` archives the counters and removes the functions, leaving listing contacts and inquiries intact.

Run the application tests from `dev.chinesearizona.com/web`. They simulate tagged searches, duplicate taps, privacy settings, hidden listings, unavailable storage, invalid input and saved inquiries without network calls.

```sh
npm test -- tests/directory-metrics.test.tsx tests/directory-metrics-client.test.ts \
  tests/business-contact-clicks-route.test.ts tests/business-inquiries-route.test.ts \
  tests/business-leads.test.ts tests/business-leads-ui.test.tsx tests/business-cards.test.tsx \
  tests/owner-dashboard.test.tsx tests/publisher-pages-truth.test.tsx
```

Use a fresh **disposable PostgreSQL cluster** with no existing roles named `anon`, `authenticated` or `service_role` for this SQL check. The fixture creates those roles in a transaction, exercises grants, validation, counter increments, month boundaries and the rollback, then rolls the transaction back.

```sh
psql -X -v ON_ERROR_STOP=1 -f tests/sql/directory-metrics.sql
```

For a production-build rehearsal, use a private loopback instance with an isolated PostgreSQL database, the local socket transport, a synthetic public business, a configured test-only visitor key and email disabled. Never point that test at the public website or the shared inbox. Use the request headers and JSON fixtures in the route tests. Confirm that two attempts for each of the three buttons and a honeypot followed by one valid inquiry produce one call tap, one directions tap, one website tap and one saved inquiry in both reports. The submitted page path should match the public listing with the query and fragment removed.
