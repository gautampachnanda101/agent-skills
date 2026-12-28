// The worker. It reads order-created messages and sends the confirmation email.
import amqp from 'amqplib';
import nodemailer from 'nodemailer';
const mail = nodemailer.createTransport({ host: process.env.SMTP_HOST });
async function sendConfirmationEmail(order) {
  await mail.sendMail({ to: order.email, subject: 'Your order', text: 'Thanks for your order.' });
}
export async function start() {
  const channel = await (await amqp.connect(process.env.AMQP_URL)).createChannel();
  channel.consume('order-created', (msg) => sendConfirmationEmail(JSON.parse(msg.content)));
}
