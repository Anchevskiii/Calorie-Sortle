import { connect } from 'amqp-connection-manager';
import type { LogEntry } from './logger';

export const LOG_EXCHANGE = 'caloriesort.logs';
export const LOG_QUEUE = 'caloriesort.logs.queue';

export interface LogPublisher {
  publish(entry: LogEntry, messageId: string): Promise<void>;
  close(): Promise<void>;
}

export function rabbitPublisher(env: NodeJS.ProcessEnv = process.env): LogPublisher {
  const hostname = env.RABBITMQ_HOST || 'localhost';
  const port = Number(env.RABBITMQ_PORT);
  const username = env.RABBITMQ_USER;
  const password = env.RABBITMQ_PASSWORD;
  if (!username || !password || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid RabbitMQ configuration');
  }

  const connection = connect([{ hostname, port, username, password, vhost: '/' }], {
    connectionOptions: { timeout: 5000 },
    reconnectTimeInSeconds: 2,
  });
  const offline = () => console.error('RabbitMQ unavailable, reconnecting');
  connection.on('connectFailed', offline);
  connection.on('disconnect', offline);
  const channel = connection.createChannel({
    confirm: true,
    publishTimeout: 5000,
  });
  channel.on('error', () => console.error('RabbitMQ logging channel error'));
  return {
    async publish(entry, messageId) {
      await channel.publish(LOG_EXCHANGE, '', Buffer.from(JSON.stringify(entry)), {
        contentType: 'application/json',
        persistent: true,
        messageId,
        correlationId: entry.correlationId,
      });
    },
    close: () => connection.close(),
  };
}
