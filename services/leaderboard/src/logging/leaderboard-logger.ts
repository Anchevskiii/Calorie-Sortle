import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { Logger } from '@caloriesort/logging';

@Injectable()
export class LeaderboardLogger extends Logger implements OnApplicationShutdown {
  constructor() {
    const { RABBITMQ_HOST, RABBITMQ_PORT, RABBITMQ_USER, RABBITMQ_PASSWORD } = process.env;
    const configured = RABBITMQ_HOST || RABBITMQ_PORT || RABBITMQ_USER || RABBITMQ_PASSWORD;
    super('leaderboard', configured ? undefined : {
      async publish(entry) { console.log(JSON.stringify(entry)); },
      async close() {},
    });
  }

  onApplicationShutdown() {
    return this.close();
  }
}
