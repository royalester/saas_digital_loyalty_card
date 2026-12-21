import { existsSync, mkdirSync } from "node:fs";
import { closeDb, systemDb } from "../src/db/client";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) mkdirSync(".data", { recursive: true });
const db = await systemDb();
const { migrate } = process.env.DATABASE_URL ? await import("drizzle-orm/postgres-js/migrator") : await import("drizzle-orm/pglite/migrator");
await migrate(db as never, { migrationsFolder: "src/db/migrations" });
console.log("Database is up to date.");
await closeDb();
