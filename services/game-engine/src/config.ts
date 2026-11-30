/** Service settings from environment variables (see .env.example). Injected as a Nest provider. */
export class AppConfig {
  constructor(
    readonly databaseUrl: string,
    readonly dbPoolMax: number,
    readonly foodCatalogUrl: string,
    /** Empty while Leaderboard does not exist yet: results are kept and sent later (D12). */
    readonly leaderboardUrl: string | undefined,
    readonly dailyTimeZone: string,
    /** How often finished results are re-sent and expired timed games closed. 0 turns it off (tests). */
    readonly maintenanceIntervalMs: number,
  ) {}
}

function positiveInt(name: string, raw: string | undefined, fallback: number, min = 1): number {
  const value = Number(raw ?? fallback);
  if (!Number.isInteger(value) || value < min) throw new Error(`Invalid ${name}: ${raw}`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  if (!env.FOOD_CATALOG_URL) throw new Error('FOOD_CATALOG_URL is not set');

  const timeZone = env.DAILY_TIMEZONE ?? 'Europe/Ljubljana';
  // Throws a RangeError for an unknown time zone.
  new Intl.DateTimeFormat('en-CA', { timeZone });

  return new AppConfig(
    env.DATABASE_URL,
    positiveInt('DB_POOL_MAX', env.DB_POOL_MAX, 5),
    env.FOOD_CATALOG_URL.replace(/\/$/, ''),
    env.LEADERBOARD_URL ? env.LEADERBOARD_URL.replace(/\/$/, '') : undefined,
    timeZone,
    positiveInt('MAINTENANCE_INTERVAL_MS', env.MAINTENANCE_INTERVAL_MS, 30_000, 0),
  );
}
