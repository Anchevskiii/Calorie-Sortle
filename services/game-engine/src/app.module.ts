import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { RequestLogging } from './common/logging.js';
import { CoreModule } from './core.module.js';
import { GamesModule } from './games/games.module.js';
import { HealthModule } from './health/health.module.js';
import { SettingsModule } from './settings/settings.module.js';

@Module({
  imports: [CoreModule, HealthModule, SettingsModule, GamesModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLogging).forRoutes('*');
  }
}
