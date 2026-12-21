import { existsSync, mkdirSync } from "node:fs";
import { closeDb, systemDb } from "../src/db/client";
import { databaseUrl } from "../src/db/url";

/** `pnpm db:migrate` updates the local database. `pnpm db:migrate:live` updates Supabase. */
const live = process.argv.includes("--live");
const file = live ? ".env.supabase.local" : ".env.local";
if (existsSync(file)) process.loadEnvFile(file);
// Schema changes need a direct session rather than the transaction pooler.
if (live) process.env.DATABASE_URL = process.env.POSTGRES_URL_NON_POOLING;
if (live && !databaseUrl()) throw new Error("Run: vercel env pull .env.supabase.local --environment=production");
if (!databaseUrl()) mkdirSync(".data", { recursive: true });
const db = await systemDb();
const { migrate } = databaseUrl() ? await import("drizzle-orm/postgres-js/migrator") : await import("drizzle-orm/pglite/migrator");
await migrate(db as never, { migrationsFolder: "src/db/migrations" });
console.log(`${live ? "Supabase" : "Local"} database is up to date.`);
await closeDb();
