# Shop architecture

The shop has five parts.

- **Storefront** (`src/web`): the customer-facing web app.
- **Orders API** (`src/orders`): takes orders and stores them in Postgres.
- **Worker** (`src/worker`): sends the confirmation email for each order.
- **Queue**: an AMQP queue named `order-created` that carries each order from the Orders API to the Worker.
- **Mail relay**: the SMTP server named by the `SMTP_HOST` setting, which delivers the confirmation emails.

How they connect:

- The storefront calls the Orders API over HTTP.
- The Orders API reads and writes orders in Postgres.
- The Orders API publishes each order to the queue, and the Worker reads from it.
- The Worker sends each confirmation email through the Mail relay over SMTP.
