import { sql } from "drizzle-orm";
import { systemDb, type Tx } from "./client";

/** Runs work as the restricted shop role. Postgres hides every other shop's rows. */
export async function withTenant<T>(tenantId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
  const db = await systemDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${tenantId}, true)`);
    await tx.execute(sql`set local role konek_app`);
    return work(tx);
  });
}

/** Read-only view of the cards held by one customer's phone, across shops. */
export async function withWallet<T>(walletId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
  const db = await systemDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.wallet_id', ${walletId}, true)`);
    await tx.execute(sql`set local role konek_wallet`);
    return work(tx);
  });
}
