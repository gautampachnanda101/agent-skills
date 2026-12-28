// The storefront. It forwards the checkout form body to the orders API unchanged.
import http from 'node:http';
const ORDERS_URL = process.env.ORDERS_URL || 'http://orders-api:8080';
http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/checkout') {
    const upstream = await fetch(`${ORDERS_URL}/orders`, { method: 'POST', body: req.body });
    return res.end(await upstream.text());
  }
  res.end('<html><body>Shop</body></html>');
}).listen(3000);
