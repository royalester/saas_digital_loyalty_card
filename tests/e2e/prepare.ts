import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { migrate } from "drizzle-orm/pglite/migrator";
import { branches } from "../../src/db/schema";
import { closeDb, systemDb } from "../../src/db/client";
import { withTenant } from "../../src/db/with-tenant";
import { addStaff, createPairing } from "../../src/modules/staff/service";
import { createShop } from "../../src/modules/tenants/service";

const dir = process.env.PGLITE_DIR ?? "./.data/e2e";
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
await migrate((await systemDb()) as never, { migrationsFolder: "src/db/migrations" });
const out: Record<string, { slug: string; pair: string }> = {};
for (const type of ["cafe", "laundry", "salon"] as const) {
  const name = { cafe: "Kape Kanto", laundry: "Labada Express", salon: "Salon Amihan" }[type];
  const { shop } = await createShop({ name, shopType: type, ownerUserId: crypto.randomUUID() });
  await addStaff(shop.id, { name: "Jo", pin: "1111" });
  await addStaff(shop.id, { name: "Max", pin: "2222", role: "manager" });
  const [b] = await withTenant(shop.id, (tx) => tx.select().from(branches));
  out[type] = { slug: shop.slug, pair: `/staff/pair?code=${await createPairing(shop.id, b!.id, "Counter")}` };
}
writeFileSync(`${dir}.json`, JSON.stringify(out));
await closeDb();
