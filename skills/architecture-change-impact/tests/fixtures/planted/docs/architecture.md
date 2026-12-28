# Shop architecture

- **Storefront** (`src/web`) forwards checkout to the Orders API over HTTP.
- **Orders API** (`src/orders`) stores orders in Postgres and publishes each to the `order-created` queue.
- **Worker** (`src/worker`) reads the queue and emails a confirmation through an SMTP relay.
