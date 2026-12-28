// The orders API. POST /orders validates the body, scores it, charges the card, stores the order, and publishes it to the queue.
import http from 'node:http';
import pg from 'pg';
import amqp from 'amqplib';
import { scoreOrder } from './fraud.js';
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
function validateOrder(order) {
  if (typeof order.email !== 'string') throw new Error('email is required');
  if (!Number.isInteger(order.total_cents)) throw new Error('total_cents must be a whole number');
}
async function charge(order) {
  const res = await fetch('https://pay.example.test/v1/charge', { method: 'POST', body: JSON.stringify({ amount: order.total_cents }) });
  if (!res.ok) throw new Error('payment failed');
}
async function createOrder(order) {
  validateOrder(order);
  await scoreOrder(order);
  await charge(order);
  await db.query('insert into orders (email, total_cents) values ($1, $2)', [order.email, order.total_cents]);
  const channel = await (await amqp.connect(process.env.AMQP_URL)).createChannel();
  channel.sendToQueue('order-created', Buffer.from(JSON.stringify(order)));
}
http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/orders') { await createOrder(JSON.parse(req.body)); return res.end('{}'); }
  res.statusCode = 404; res.end();
}).listen(8080);
