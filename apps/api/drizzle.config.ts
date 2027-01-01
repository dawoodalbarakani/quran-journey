import type { Config } from 'drizzle-kit';

export default {
  dialect: 'sqlite',
  schema: './src/database/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_PATH ?? './data/quran-journey.sqlite',
  },
} satisfies Config;
