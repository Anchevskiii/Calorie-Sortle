import { connect, type GetMessage } from 'amqplib';

// The services publish to the fanout exchange caloriesort.logs, and RabbitMQ copies every message into this queue,
// where it waits until POST /logs. Compose creates both (rabbitmq/definitions.json).
export const QUEUE = 'caloriesort.logs.queue';

/**
 * Takes the messages from the log queue one by one until it is empty and passes each one to `save`.
 * A message is acknowledged (= removed from the queue) only after `save` succeeds.
 * If `save` fails, the message goes back to the queue and the transfer stops with that error.
 * Returns how many messages were moved.
 */
export async function takeAllLogs(rabbitUrl: string, save: (message: GetMessage) => Promise<void>): Promise<number> {
  const connection = await connect(rabbitUrl);
  // Without a listener, a dropped connection would crash the whole service (the error is reported anyway).
  connection.on('error', () => {});
  try {
    const channel = await connection.createChannel();
    try {
      let transferred = 0;
      let message: GetMessage | false;
      while ((message = await channel.get(QUEUE)) !== false) {
        try {
          await save(message);
        } catch (err) {
          channel.nack(message, false, true); // true = put it back into the queue
          throw err;
        }
        channel.ack(message);
        transferred++;
      }
      return transferred;
    } finally {
      await channel.close().catch(() => {}); // waits until RabbitMQ has received the acks
    }
  } finally {
    await connection.close().catch(() => {});
  }
}
