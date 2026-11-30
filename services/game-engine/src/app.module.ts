import { Module } from '@nestjs/common';
import { CoreModule } from './core.module.js';
import { GamesModule } from './games/games.module.js';
import { HealthModule } from './health/health.module.js';
import { SettingsModule } from './settings/settings.module.js';

@Module({
  imports: [CoreModule, HealthModule, SettingsModule, GamesModule],
})
export class AppModule {}
