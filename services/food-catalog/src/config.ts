export interface AppConfig {
  host: string;
  port: number;
  logLevel: string;
  databaseUrl: string;
  dbPoolMax: number;
  /** Only needed for USDA search and import. Without it those routes answer 503. */
  usdaApiKey: string | undefined;
}

function positiveInt(name: string, raw: string | undefined, fallback: number, max = Number.MAX_SAFE_INTEGER): number {
  const value = Number(raw ?? fallback);
  if (!Number.isInteger(value) || value <= 0 || value > max) throw new Error(`Invalid ${name}: ${raw}`);
  return value;
}

/** Reads service settings from environment variables (see .env.example). */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

  return {
    host: env.HOST ?? '0.0.0.0',
    port: positiveInt('PORT', env.PORT, 3000, 65535),
    logLevel: env.LOG_LEVEL ?? 'info',
    databaseUrl: env.DATABASE_URL,
    dbPoolMax: positiveInt('DB_POOL_MAX', env.DB_POOL_MAX, 5, 50),
    usdaApiKey: env.USDA_API_KEY || undefined,
  };
}
