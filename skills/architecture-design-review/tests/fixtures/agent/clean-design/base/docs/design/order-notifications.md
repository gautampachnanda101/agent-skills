# Design: order notifications

## Goal

Tell each customer by email when their order is placed.

- 99% of emails are handed to the mail provider within 60 seconds of the order being placed.
- No order's email is lost if the Notifier restarts or crashes.
- A customer may, rarely, receive the same email twice after a crash. We accept this: a duplicate confirmation is harmless and a lost one is not. The mail provider's idempotency key, set to the order id, removes the duplicates it can.
- Cost: under 50 dollars a month at 20,000 orders a month.

## Options considered

| Option | Why not |
| --- | --- |
| Send the email inside the Orders API request | A slow mail provider would slow every order, and a failure would have to fail or lose the order |
| Poll the orders table | Adds load to the system of record and delays the email by the polling interval |
| Use the existing `order-created` queue (chosen) | The queue already exists, decouples the Orders API from the mail provider, and costs nothing extra |

## Changes to what exists

- **The Worker.** Today `src/worker/index.js` consumes `order-created` with `noAck: true` and only logs each message. A second consumer on the same queue would compete with it and could lose emails, so the Notifier replaces the Worker's consumer: the logging consumer is removed in the same release. Nothing else reads this queue.
- **The Orders API.** Today `src/orders/api.js` publishes the whole order. It changes to publish only `{ orderId, email }`. The `insert` returns the generated id with `returning id`, so the id comes from Postgres. The Notifier ignores any message in the old shape that carries no `orderId`, and logs the count of ignored messages.

## Design

A new Notifier reads `order-created`. The Notifier does not log message bodies; it logs the order id only.

The Notifier acknowledges a message only after the mail provider accepts the email. It then records the order id in a `notifications_sent` table in the existing Postgres database, with a unique constraint. If a crash happens between the provider accepting and the acknowledgement, the message is redelivered and the provider's idempotency key suppresses the second email. A message that fails five times goes to a dead-letter queue named `order-created.failed`, and an alert fires when that queue is not empty.

## Rollout and rollback

Ship behind a setting that is off by default, in two steps. First deploy the Orders API change and the Notifier with the setting off. Then turn it on for 5% of orders for a week, then all. To roll back, turn the setting off and restore the logging consumer; the queue keeps its messages until a consumer is back.
