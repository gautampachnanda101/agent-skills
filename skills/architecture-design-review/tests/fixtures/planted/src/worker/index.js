// Reads order-created messages. Today it only logs them.
import amqp from 'amqplib';
export async function start() {
  const channel = await (await amqp.connect(process.env.AMQP_URL)).createChannel();
  channel.consume('order-created', (msg) => console.log('order', msg.content.length), { noAck: true });
}
