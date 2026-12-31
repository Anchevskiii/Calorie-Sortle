import { Global, Module } from '@nestjs/common';
import { FoodCatalogClient, HttpFoodCatalogClient } from './clients/food-catalog.client.js';
import { HttpLeaderboardClient, LeaderboardClient } from './clients/leaderboard.client.js';
import { Clock, SystemClock } from './common/clock.js';
import { AppLogger } from './common/logging.js';
import { AppConfig, loadConfig } from './config.js';
import { PrismaService } from './prisma/prisma.service.js';

/**
 * Shared providers. The abstract classes (Clock, FoodCatalogClient, LeaderboardClient) are the
 * injection tokens, so tests can swap the real implementations for fakes.
 */
@Global()
@Module({
  providers: [
    { provide: AppConfig, useFactory: () => loadConfig() },
    PrismaService,
    { provide: Clock, useClass: SystemClock },
    { provide: FoodCatalogClient, useClass: HttpFoodCatalogClient },
    { provide: LeaderboardClient, useClass: HttpLeaderboardClient },
    AppLogger,
  ],
  exports: [AppConfig, PrismaService, Clock, FoodCatalogClient, LeaderboardClient, AppLogger],
})
export class CoreModule {}
