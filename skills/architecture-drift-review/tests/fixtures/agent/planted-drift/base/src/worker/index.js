// The worker. It reads order-created messages and emails the customer a confirmation with the total, through the mail provider's HTTP API.
import amqp from 'amqplib';
export async function start() {
  const channel = await (await amqp.connect(process.env.AMQP_URL)).createChannel();
  channel.consume('order-created', async (msg) => {
    const order = JSON.parse(msg.content);
    await fetch('https://mail.example.test/v1/send', { method: 'POST', headers: { authorization: `Bearer ${process.env.MAIL_API_KEY}` }, body: JSON.stringify({ to: order.email, subject: 'Your order', text: `Thanks. Your total is ${order.total_cents / 100}.` }) });
    channel.ack(msg);
  });
}
