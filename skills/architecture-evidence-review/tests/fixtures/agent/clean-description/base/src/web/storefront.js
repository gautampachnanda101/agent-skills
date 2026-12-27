// The storefront: serves the shop pages and sends each order to the orders API over HTTP.
import http from 'node:http';
const ORDERS_URL = process.env.ORDERS_URL || 'http://orders-api:8080';
async function placeOrder(order) {
  const res = await fetch(`${ORDERS_URL}/orders`, { method: 'POST', body: JSON.stringify(order) });
  return res.json();
}
http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/checkout') return res.end(JSON.stringify(await placeOrder(JSON.parse(req.body))));
  res.end('<html><body>Shop</body></html>');
}).listen(3000);
