import { branches } from "@/db/schema";
import { databaseUrl } from "@/db/url";
import { withTenant } from "@/db/with-tenant";
import { addStaff, createPairing } from "@/modules/staff/service";
import { createShop, findShop } from "./service";

/** Sample shops have publicly known PINs, so they may only exist in the embedded local database, never beside real shops. */
export const samplesAllowed = () => !databaseUrl() && (process.env.NODE_ENV !== "production" || !!process.env.PGLITE_DIR);

const samples = [
  { slug: "kape-kanto", name: "Kape Kanto", shopType: "cafe" },
  { slug: "labada-express", name: "Labada Express", shopType: "laundry" },
  { slug: "salon-amihan", name: "Salon Amihan", shopType: "salon" },
] as const;

export async function ensureSamples() {
  if (!samplesAllowed()) throw new Error("Sample shops are only for the local database.");
  const shops = [];
  for (const { slug, name, shopType } of samples) {
    let shop = await findShop(slug);
    if (!shop) {
      shop = (await createShop({ name, shopType, ownerUserId: crypto.randomUUID() })).shop;
      await addStaff(shop.id, { name: "Jo", pin: "1111" });
      await addStaff(shop.id, { name: "Max (manager)", pin: "2222", role: "manager" });
    }
    shops.push(shop);
  }
  return shops;
}

export async function samplePairingPath(slug: string) {
  const shop = (await ensureSamples()).find((s) => s.slug === slug);
  if (!shop) throw new Error("Unknown sample shop.");
  const [branch] = await withTenant(shop.id, (tx) => tx.select({ id: branches.id }).from(branches));
  return `/staff/pair?code=${await createPairing(shop.id, branch!.id, "Counter phone")}`;
}
