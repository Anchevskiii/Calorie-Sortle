import { Module } from '@nestjs/common';
import { DailyController } from '../daily/daily.controller.js';
import { DailyRepository } from '../daily/daily.repository.js';
import { DailyService } from '../daily/daily.service.js';
import { SettingsModule } from '../settings/settings.module.js';
import { GameMaintenance } from './game-maintenance.js';
import { GamesController } from './games.controller.js';
import { GamesRepository } from './games.repository.js';
import { GamesService } from './games.service.js';
import { ResultsReporter } from './results-reporter.js';
import { RoundFactory } from './round-factory.js';

@Module({
  imports: [SettingsModule],
  // DailyController first: its static route /games/daily must be matched before /games/:id.
  controllers: [DailyController, GamesController],
  providers: [DailyRepository, DailyService, GamesRepository, RoundFactory, GamesService, ResultsReporter, GameMaintenance],
  exports: [GameMaintenance, GamesService],
})
export class GamesModule {}
