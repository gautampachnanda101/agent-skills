# Shop architecture

Last reviewed against the code on 2026-06-01.

- **Storefront** (`src/web`) forwards checkout to the Orders API over HTTP.
- **Orders API** (`src/orders`) stores orders in Postgres and publishes each to the `order-created` queue. Its only call to an outside service is to the payment provider.
- **Worker** (`src/worker`) reads the queue and emails a confirmation through an SMTP relay.
- **Nightly export** (`src/export`) writes yesterday's orders to a CSV file for the accountants.
