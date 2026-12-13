import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { Logger, type LogPublisher } from '@caloriesort/logging';

function localPublisher(): LogPublisher {
  return {
    async publish(entry) {
      console.log(JSON.stringify(entry));
    },
    async close() {},
  };
}

@Injectable()
export class GatewayLogger extends Logger implements OnApplicationShutdown {
  constructor() {
    const { RABBITMQ_HOST, RABBITMQ_PORT, RABBITMQ_USER, RABBITMQ_PASSWORD } = process.env;
    const configured = RABBITMQ_HOST || RABBITMQ_PORT || RABBITMQ_USER || RABBITMQ_PASSWORD;
    super('api-gateway', configured ? undefined : localPublisher());
  }

  onApplicationShutdown() {
    return this.close();
  }
}
