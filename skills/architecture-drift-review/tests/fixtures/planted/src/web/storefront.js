// The storefront. It forwards the checkout form to the Orders API.
export async function checkout(form) {
  const res = await fetch(`${process.env.ORDERS_URL}/orders`, { method: 'POST', body: JSON.stringify({ email: form.email, total_cents: form.total_cents }) });
  return res.ok;
}
