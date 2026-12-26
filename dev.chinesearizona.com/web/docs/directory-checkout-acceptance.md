# Directory checkout review without charges

For issues #686, #374 and #695. Keep `DIRECTORY_CHECKOUT_MODE` and `DIRECTORY_CLICK_ADS` unset. These checks use only synthetic events, an offline Stripe SDK signature and a disposable local database. No Stripe account, API requests or real payment methods are needed.

## Review checklist

- [ ] From `dev.chinesearizona.com/web`, run the focused tests below. Confirm that a missing or mismatched key, missing storage, incorrect signature, wrong owner, hidden listing and unverified listing cannot start or grant a purchase. A retryable write failure returns 503 without payment details.
- [ ] In a fresh local PostgreSQL cluster, run the SQL test below. The cluster must have no existing application roles or tables. The test creates its fixtures inside a transaction and rolls everything back.
- [ ] Verify that created, pending, expired and failed sessions grant nothing. A paid event or verified owner return grants one term. A duplicate delivery, delayed payment, top-up replay or refund received first cannot grant an extra term or extra credit.
- [ ] Confirm that a full refund cancels only its plan term. A partial plan refund keeps the term active. An ad refund debits only newly refunded credit. A closed campaign stays closed. Reopen the owner dashboard without checkout parameters and check that pending payments and refunds remain visible. An open checkout, pending payment or owner review blocks a second purchase of the same plan or ad, including a changed amount or interval. Resolve any `review` receipts privately before accepting more payments from those owners.
- [ ] Inspect both languages. Only confirmed payments get confirmation copy. Sponsored placements carry “Sponsored” or “贊助” labels. Organic order, ratings, verification and editorial picks stay independent. The public event endpoint returns only `recorded` and `billed`.
- [ ] Run `bash tests/sql/directory-checkout-races.sh` as a non-root user with PostgreSQL 17 tools on the path. The script creates its own private Unix socket and temporary cluster and removes them on exit. Eight simultaneous orders must produce one hold. Eight confirmations must produce one campaign. Eight clicks by the same visitor followed by 40 different visitors must debit exactly 33 clicks at $3, with $1 left in a $100 campaign.
- [ ] Check that disabling click ads stops public exposure and billing. Existing live listing plans still run with checkout disabled. With delivery enabled separately, eligible legacy campaigns can still run. A simulated failed budget update leaves no corresponding click in the ledger. The same click can then succeed once on retry.
- [ ] In the isolated tests, verify that a same-origin eligible click can reach the ledger. A repeated click in the same tab on the same path must not send twice. Dev and preview hosts, snapshot mode, fixture traffic, marked tests, recognized automation, privacy opt-outs and prefetches must not count. An untrusted click or blocked session storage must leave links usable without an event. The route limits input to 1 KiB. These checks filter known signals and do not prove that every remaining event is a human.
- [ ] Leave production checkout disabled. Record the test results, database version and any outstanding reconciliation in the review.

```sh
node node_modules/vitest/vitest.mjs run tests/listing-plans*.test.* tests/directory-ad*.test.* tests/stripe-webhook-route.test.ts tests/trust-badges.test.tsx tests/business-detail.test.tsx tests/metro-category-pages.test.tsx tests/owner-dashboard.test.tsx
```

Set `PGHOST` to the private Unix socket directory of a disposable local cluster. Set `PGUSER` and `PGPORT` for that cluster.

```sh
case "$PGHOST" in
  /*) psql -X -v ON_ERROR_STOP=1 -h "$PGHOST" -d postgres -f tests/sql/directory-checkout.sql ;;
  *) echo "A private local PostgreSQL socket directory is required." ;;
esac
```

## Separate operator release

Use a **fresh installation** of `20261226001356_directory_checkout_receipts.sql` from this release after the campaign and plan migrations. The earlier uninstalled draft used the same filename. Its readiness response was `ready`. Do not rely on filename history alone. A fresh schema must return `ready_v2` to `select public.apply_directory_checkout('{"action":"ready"}'::jsonb)` as `service_role`. If a previous draft has ever been applied, pause checkout and click delivery and plan a reviewed migration from that exact schema before proceeding.

The service role needs execute rights on `public.apply_directory_checkout(jsonb)`, `public.directory_contract_mode(text)` and `public.record_directory_ad_event(jsonb)`. Its ad event ledger needs only select and insert. The two write procedures use the caller's table privileges and row policies. Browser roles never receive these permissions. Exercise payments using the actual restricted service role after loading the private schema.

Reconcile older payments and any open pre-migration sessions before enabling checkout. Historical campaigns retain only the latest payment identifier. Earlier top-ups need separate reconciliation. A null session is treated as a manual live contract. Verify that provenance and review any unknown identifiers separately. Unsupported IDs remain stored without receiving placement or spend. The rollback archives receipts and preserves applied terms. Reconcile outstanding orders, then gate checkout and click delivery before rollback.

A separate sandbox must use its own database, matching test key, signing secret and `DIRECTORY_CHECKOUT_MODE=test`. Live checkout requires explicit `DIRECTORY_CHECKOUT_MODE=live`, matching credentials and owner approval. Keep mock, sandbox and production databases separate. Only an explicitly selected test environment with a matching test key uses test terms. Mock contracts require development mode, `DIRECTORY_ADS_DEV_MODE=true` and no Stripe key. Disabling new live sales leaves paid live listing terms and signed settlement and refund handling intact.

Legacy per-click delivery and spending require `DIRECTORY_CLICK_ADS=enabled`. In local mode, also provide a stable private `DIRECTORY_VISITOR_KEY` across all app workers and restarts. Verify the trusted ingress forwards a consistent visitor address. New per-click checkout additionally requires the explicit checkout mode and remains outside the approved flat-fee offering. With click delivery off, owners still have access to their private campaign history.

The signed endpoint is `/api/shop/webhooks/stripe`. Verify `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` and `charge.refunded`. Stripe documents [event types](https://docs.stripe.com/api/events/types), [duplicate and out-of-order webhook delivery](https://docs.stripe.com/webhooks), [payment reference propagation](https://docs.stripe.com/metadata) and [refunds](https://docs.stripe.com/refunds). Account configuration and any live purchase or refund are separate owner actions.

## Recovering an interrupted checkout

1. Keep the reservation in place. The application stores a private `hold_` identifier before contacting Stripe and binds the returned session before showing a payment URL. It sends `directory-<checkout_ref>` as the idempotency key. If binding fails, it attempts to expire the matching session and withholds its URL.
2. A signed event can match the exact reference if a bind response was lost. Inspect only the corresponding account and mode. Reconcile the reference, amount, owner, product, payment intent and external status. Keep all identifiers private.
3. Closing a browser tab, returning via a cancel URL, a transport timeout and passing `expires_at` do not prove that an order failed. Keep ambiguous orders blocked. A pending bank payment stays reserved through expiry until a verified payment or failure. Prefer redelivery of the matching signed event. If no provider session exists, document the evidence and obtain an operator-reviewed correction for that exact private receipt. Never clear holds in bulk or recreate orders solely because the clock elapsed.
4. Confirm the receipt and term or credit agree, then check the signed-in dashboard. A confirmed expiry or failure permits a fresh attempt. An applied payment can only be intentionally renewed for a new term. An ownership or eligibility change puts a payment into private review.
