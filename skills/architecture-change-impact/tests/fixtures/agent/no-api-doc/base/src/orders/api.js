// The orders API. POST /orders validates the body, stores the order, and publishes it to the queue.
import http from 'node:http';
import pg from 'pg';
import amqp from 'amqplib';
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
function validate(order) {
  if (typeof order.email !== 'string') throw new Error('email is required');
  if (!Number.isInteger(order.total_cents)) throw new Error('total_cents must be a whole number');
}
async function createOrder(order) {
  validate(order);
  await db.query('insert into orders (email, total_cents) values ($1, $2)', [order.email, order.total_cents]);
  const channel = await (await amqp.connect(process.env.AMQP_URL)).createChannel();
  channel.sendToQueue('order-created', Buffer.from(JSON.stringify(order)));
}
http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/orders') { await createOrder(JSON.parse(req.body)); return res.end('{}'); }
  res.statusCode = 404; res.end();
}).listen(8080);
