# Shop architecture

- **Orders API** (`src/orders`): stores each order in Postgres and publishes it to the `order-created` queue.
- **Worker** (`src/worker`): reads `order-created` and does the follow-up work.
- **Postgres**: the system of record. It is the only data store.
