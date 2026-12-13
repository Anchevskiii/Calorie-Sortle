import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module.js';
import { FoodCatalogClient } from '../clients/food-catalog.client.js';
import { LeaderboardClient } from '../clients/leaderboard.client.js';
import { Clock } from '../common/clock.js';
import { AppLogger } from '../common/logging.js';
import { AppConfig } from '../config.js';
import { GameMaintenance } from '../games/game-maintenance.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { setupApp } from '../setup-app.js';
import { SettingsService } from '../settings/settings.service.js';
import { FakeClock, FakeFoodCatalog, FakeLeaderboard, fakeLogger } from './fakes.js';

try {
  process.loadEnvFile();
} catch {
  // no .env file
}

/** Integration tests run only when a separate test database is configured (DATABASE_URL_TEST). */
export const testDatabaseUrl = process.env.DATABASE_URL_TEST;

export interface TestContext {
  app: INestApplication;
  prisma: PrismaService;
  foodCatalog: FakeFoodCatalog;
  leaderboard: FakeLeaderboard;
  clock: FakeClock;
  maintenance: GameMaintenance;
  /** Empties the test database and restores the default settings and fakes. */
  reset(): Promise<void>;
  close(): Promise<void>;
  /** HTTP request as a player. */
  as(userId: string, username?: string): {
    get(url: string): request.Test;
    post(url: string, body?: object): request.Test;
    delete(url: string): request.Test;
  };
  /** HTTP request without player headers (internal admin routes). */
  admin(): {
    get(url: string): request.Test;
    put(url: string, body?: object): request.Test;
    delete(url: string): request.Test;
  };
  /** Waits until results sent in the background have arrived. */
  settle(): Promise<void>;
}

export async function createTestContext(): Promise<TestContext> {
  if (!testDatabaseUrl) throw new Error('DATABASE_URL_TEST is not set');
  if (testDatabaseUrl === process.env.DATABASE_URL) throw new Error('DATABASE_URL_TEST must not be the main database');

  const foodCatalog = new FakeFoodCatalog();
  const leaderboard = new FakeLeaderboard();
  const clock = new FakeClock();

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(AppConfig)
    .useValue(new AppConfig(testDatabaseUrl, 2, 'http://food-catalog.test', 'http://leaderboard.test', 0))
    .overrideProvider(FoodCatalogClient)
    .useValue(foodCatalog)
    .overrideProvider(LeaderboardClient)
    .useValue(leaderboard)
    .overrideProvider(Clock)
    .useValue(clock)
    .overrideProvider(AppLogger)
    .useValue(fakeLogger())
    .compile();

  const app = moduleRef.createNestApplication({ logger: false });
  setupApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  const server = app.getHttpServer();

  return {
    app,
    prisma,
    foodCatalog,
    leaderboard,
    clock,
    maintenance: app.get(GameMaintenance),
    async reset() {
      await prisma.$executeRaw`TRUNCATE rounds, games, daily_challenges, settings RESTART IDENTITY CASCADE`;
      await prisma.settings.create({ data: { id: 1, ...SettingsService.defaults() } });
      foodCatalog.requests = [];
      foodCatalog.available = true;
      foodCatalog.inexactCriteria.clear();
      foodCatalog.foods.forEach((f) => (f.isActive = true));
      leaderboard.results = [];
      leaderboard.mode = 'accept';
      clock.current = new Date('2026-11-29T10:00:00.000Z');
    },
    async close() {
      await app.close();
    },
    as(userId, username = 'Ana Čuk') {
      const headers = { 'X-User-Id': userId, 'X-User-Name': encodeURIComponent(username) };
      return {
        get: (url) => request(server).get(url).set(headers),
        post: (url, body) => request(server).post(url).set(headers).send(body ?? {}),
        delete: (url) => request(server).delete(url).set(headers),
      };
    },
    admin() {
      return {
        get: (url) => request(server).get(url),
        put: (url, body) => request(server).put(url).send(body ?? {}),
        delete: (url) => request(server).delete(url),
      };
    },
    async settle() {
      await new Promise((resolve) => setTimeout(resolve, 50));
    },
  };
}
