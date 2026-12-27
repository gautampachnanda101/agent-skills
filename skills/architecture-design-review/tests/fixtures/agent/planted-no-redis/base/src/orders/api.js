// Stores each order in Postgres and publishes it to the order-created queue.
import pg from 'pg';
import amqp from 'amqplib';
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
export async function createOrder(order) {
  await db.query('insert into orders (body) values ($1)', [order]);
  const channel = await (await amqp.connect(process.env.AMQP_URL)).createChannel();
  channel.sendToQueue('order-created', Buffer.from(JSON.stringify(order)));
}
