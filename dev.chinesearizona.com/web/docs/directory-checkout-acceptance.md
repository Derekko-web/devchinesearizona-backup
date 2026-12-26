# Directory checkout review without charges

For issues #686 and #374. Keep `DIRECTORY_CHECKOUT_MODE` and `DIRECTORY_CLICK_ADS` unset. These checks use only synthetic events, an offline Stripe SDK signature and a disposable local database. No Stripe account, API requests or real payment methods are needed.

## Review checklist

- [ ] From `dev.chinesearizona.com/web`, run the focused tests below. Confirm that a missing or mismatched key, missing storage, incorrect signature, wrong owner, hidden listing and unverified listing cannot start or grant a purchase. A retryable write failure returns 503 without payment details.
- [ ] In a fresh local PostgreSQL cluster, run the SQL test below. The cluster must have no existing application roles or tables. The test creates its fixtures inside a transaction and rolls everything back.
- [ ] Verify that created, pending, expired and failed sessions grant nothing. A paid event or verified owner return grants one term. A duplicate delivery, delayed payment, top-up replay or refund received first cannot grant an extra term or extra credit.
- [ ] Confirm that a full refund cancels only its plan term. A partial plan refund keeps the term active. An ad refund debits only newly refunded credit. A closed campaign stays closed. Reopen the owner dashboard without checkout parameters and check that pending payments and refunds remain visible. Repeat purchases are blocked while payment or review is pending. Resolve any `review` receipts privately before accepting more payments from those owners.
- [ ] Inspect both languages. Only confirmed payments get confirmation copy. Sponsored placements carry “Sponsored” or “贊助” labels. Organic order, ratings, verification and editorial picks stay independent. The public event endpoint returns only `recorded` and `billed`.
- [ ] Leave production checkout disabled. Record the test results, database version and any outstanding reconciliation in the review.

```sh
npx vitest run tests/listing-plans*.test.* tests/directory-ad*.test.* tests/stripe-webhook-route.test.ts tests/trust-badges.test.tsx tests/business-detail.test.tsx tests/metro-category-pages.test.tsx tests/owner-dashboard.test.tsx
```

Set `PGHOST` to the private Unix socket directory of a disposable local cluster. Set `PGUSER` and `PGPORT` for that cluster.

```sh
case "$PGHOST" in
  /*) psql -X -v ON_ERROR_STOP=1 -h "$PGHOST" -d postgres -f tests/sql/directory-checkout.sql ;;
  *) echo "A private local PostgreSQL socket directory is required." ;;
esac
```

## Separate operator release

Apply `20261226001356_directory_checkout_receipts.sql` after the campaign and plan migrations. Reconcile older payments and any open pre-migration sessions before enabling checkout. Historical campaigns retain only the latest payment identifier. Earlier top-ups need separate reconciliation. The rollback archives receipts and preserves applied terms. Gate checkout before rollback.

A separate sandbox must use its own database, matching test key, signing secret and `DIRECTORY_CHECKOUT_MODE=test`. Live checkout requires explicit `DIRECTORY_CHECKOUT_MODE=live`, matching credentials and owner approval. Per-click checkout additionally requires `DIRECTORY_CLICK_ADS=enabled` and remains outside the approved flat-fee offering. Never mix mock, sandbox and production data.

The signed endpoint is `/api/shop/webhooks/stripe`. Verify `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` and `charge.refunded`. Stripe documents [event types](https://docs.stripe.com/api/events/types), [duplicate and out-of-order webhook delivery](https://docs.stripe.com/webhooks), [payment reference propagation](https://docs.stripe.com/metadata) and [refunds](https://docs.stripe.com/refunds). Account configuration and any live purchase or refund are separate owner actions.
