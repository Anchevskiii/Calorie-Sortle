import { defineConfig, env } from 'prisma/config';

// Load .env for local development. In Docker the variables come from Compose.
try {
  process.loadEnvFile();
} catch {
  // no .env file
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx src/seed/run.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
