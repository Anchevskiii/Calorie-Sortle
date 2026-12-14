import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { Logger } from '@caloriesort/logging';

/**
 * Publishes Admin service logs to RabbitMQ via @caloriesort/logging.
 * Falls back to stdout JSON when RabbitMQ environment variables are not configured.
 */
@Injectable()
export class AdminLogger extends Logger implements OnApplicationShutdown {
  constructor() {
    const { RABBITMQ_HOST, RABBITMQ_PORT, RABBITMQ_USER, RABBITMQ_PASSWORD } = process.env;
    const configured = RABBITMQ_HOST || RABBITMQ_PORT || RABBITMQ_USER || RABBITMQ_PASSWORD;
    super(
      'admin',
      configured
        ? undefined
        : {
            async publish(entry) {
              console.log(JSON.stringify(entry));
            },
            async close() {},
          },
    );
  }

  onApplicationShutdown() {
    return this.close();
  }
}
