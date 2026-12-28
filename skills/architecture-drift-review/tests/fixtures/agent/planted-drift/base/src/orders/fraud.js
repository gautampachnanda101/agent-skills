// Asks the fraud service how risky an order is. A risky order is refused.
export async function scoreOrder(order) {
  const res = await fetch('https://fraud.example.test/v1/score', { method: 'POST', body: JSON.stringify({ email: order.email, total_cents: order.total_cents }) });
  const { risk } = await res.json();
  if (risk > 0.9) throw new Error('order refused');
}
