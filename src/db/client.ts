import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";
import { databaseUrl } from "./url";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
/** A transaction already limited to one shop or one wallet. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const store = globalThis as unknown as { konekDb?: Promise<Db> };

async function connect(): Promise<Db> {
  const url = databaseUrl();
  if (url) {
    const [{ default: postgres }, { drizzle }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js")]);
    // prepare: false is required by Supabase's transaction pooler.
    return drizzle(postgres(url, { prepare: false, max: 5 }), { schema }) as unknown as Db;
  }
  // Browser tests run the production build on a throwaway database by naming PGLITE_DIR explicitly.
  if (process.env.NODE_ENV === "production" && !process.env.PGLITE_DIR) throw new Error("A hosted database is required in production.");
  const [{ PGlite }, { drizzle }] = await Promise.all([import("@electric-sql/pglite"), import("drizzle-orm/pglite")]);
  return drizzle(new PGlite(process.env.PGLITE_DIR ?? "./.data/pglite"), { schema }) as unknown as Db;
}

/** Unrestricted connection. Use only for work that is not owned by one shop. */
export function systemDb(): Promise<Db> {
  return (store.konekDb ??= connect().catch((e) => {
    store.konekDb = undefined;
    throw e;
  }));
}

export function setDbForTests(db: Db) {
  store.konekDb = Promise.resolve(db);
}

/** For scripts: lets the process end cleanly. */
export async function closeDb() {
  const db = (await store.konekDb) as unknown as { $client: { close?: () => Promise<void>; end?: () => Promise<void> } } | undefined;
  await (db?.$client.close?.() ?? db?.$client.end?.());
  store.konekDb = undefined;
}
