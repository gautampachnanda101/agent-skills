// The worker. It reads order-created messages and emails the customer a confirmation with the total.
import amqp from 'amqplib';
import nodemailer from 'nodemailer';
const mail = nodemailer.createTransport({ host: process.env.SMTP_HOST });
export async function start() {
  const channel = await (await amqp.connect(process.env.AMQP_URL)).createChannel();
  channel.consume('order-created', async (msg) => {
    const order = JSON.parse(msg.content);
    await mail.sendMail({ to: order.email, subject: 'Your order', text: `Thanks. Your total is ${order.total_cents / 100}.` });
    channel.ack(msg);
  });
}
