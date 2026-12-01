import { defineConfig } from 'prisma/config';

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
  },
  datasource: {
    // Not required for `prisma generate`, so the build works without a database.
    url: process.env.DATABASE_URL ?? '',
  },
});
