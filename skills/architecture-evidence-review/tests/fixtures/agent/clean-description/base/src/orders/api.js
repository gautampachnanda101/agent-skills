// The orders API. It stores orders in Postgres, publishes each one to a queue, and lists them.
import http from 'node:http';
import pg from 'pg';
import amqp from 'amqplib';
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
async function createOrder(order) {
  await db.query('insert into orders (body) values ($1)', [order]);
  const channel = await (await amqp.connect(process.env.AMQP_URL)).createChannel();
  channel.sendToQueue('order-created', Buffer.from(JSON.stringify(order)));
}
http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/orders') { await createOrder(JSON.parse(req.body)); return res.end('{}'); }
  if (req.method === 'GET' && req.url === '/orders') return res.end(JSON.stringify((await db.query('select body from orders')).rows));
  res.statusCode = 404; res.end();
}).listen(8080);
