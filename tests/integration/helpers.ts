import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/db/schema";
import { setDbForTests, type Db } from "@/db/client";
import type { ShopType } from "@/config/shop-templates";
import { createWallet, joinShop } from "@/modules/customers/service";
import { addStaff, createPairing, pairDevice } from "@/modules/staff/service";
import { createShop } from "@/modules/tenants/service";

export async function freshDb() {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "src/db/migrations" });
  setDbForTests(db as unknown as Db);
  return db;
}
export type TestDb = Awaited<ReturnType<typeof freshDb>>;

let n = 0;
export async function makeShop(shopType: ShopType, name = `Shop ${++n}`) {
  const { shop, branch } = await createShop({ name, shopType, ownerUserId: crypto.randomUUID() });
  const staffId = await addStaff(shop.id, { name: "Staff", pin: "1111" });
  const managerId = await addStaff(shop.id, { name: "Manager", pin: "2222", role: "manager" });
  const device = await pairDevice(await createPairing(shop.id, branch.id, "Counter"));
  const as = (id: string) => ({ tenantId: shop.id, staffId: id, deviceId: device.deviceId });
  return { shop, branch, device, staffId, managerId, staff: as(staffId), manager: as(managerId) };
}
export async function makeMember(tenantId: string, phone = `0917${String(++n).padStart(7, "0")}`) {
  const { walletId } = await createWallet();
  const r = await joinShop(tenantId, walletId, { name: "Ana", phone, privacy: true });
  if (r.status !== "joined") throw new Error(r.status);
  return { walletId, membershipId: r.membershipId, phone };
}
export async function ledgerMatchesBalance(db: TestDb, membershipId: string) {
  const rows = await db.select().from(schema.ledgerEntries).where(eq(schema.ledgerEntries.membershipId, membershipId));
  const [b] = await db.select().from(schema.balances).where(eq(schema.balances.membershipId, membershipId));
  return { sum: rows.reduce((a, r) => a + r.units, 0), balance: b!.units, rows: rows.length };
}
export const key = () => crypto.randomUUID();
