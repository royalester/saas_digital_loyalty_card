import { eq, getTableName, sql } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { withTenant, withWallet } from "@/db/with-tenant";
import { earn } from "@/modules/loyalty/service";
import { getCard } from "@/modules/loyalty/queries";
import { issueRecovery } from "@/modules/customers/service";
import { submitPayment } from "@/modules/billing/service";
import { setShopImage } from "@/modules/media/service";
import { saveMyReview } from "@/modules/reviews/service";
import { freshDb, key, makeMember, makeShop, type TestDb } from "./helpers";

let db: TestDb, a: Awaited<ReturnType<typeof makeShop>>, b: typeof a, ma: Awaited<ReturnType<typeof makeMember>>, mb: typeof ma;
const tables = Object.values(schema).filter((t) => typeof t === "object" && t && Symbol.for("drizzle:Name") in t) as PgTable[];
// admin_log names a shop but belongs to the platform: shops can't read it at all (tested below).
const owned = tables.filter((t) => getTableConfig(t).columns.some((c) => c.name === "tenant_id") && getTableName(t) !== "admin_log");

beforeAll(async () => {
  db = await freshDb();
  await db.insert(schema.platformSettings).values({ key: "payment", value: { gcashName: "K", gcashNumber: "0917" } });
  [a, b] = [await makeShop("salon"), await makeShop("salon")];
  [ma, mb] = [await makeMember(a.shop.id), await makeMember(b.shop.id)];
  for (const [s, m] of [[a, ma], [b, mb]] as const) {
    await earn(s.staff, { membershipId: m.membershipId, amountCentavos: 50_000, idempotencyKey: key() });
    await issueRecovery(s.staff, m.membershipId);
    await submitPayment({ tenantId: s.shop.id, userId: crypto.randomUUID() }, { planId: "pro", months: "1", method: "gcash", reference: "REF" + s.shop.id.slice(0, 8) }, await sharp({ create: { width: 8, height: 8, channels: 3, background: "#fff" } }).png().toBuffer());
    await setShopImage({ tenantId: s.shop.id, userId: crypto.randomUUID() }, "logo", await sharp({ create: { width: 8, height: 8, channels: 3, background: "#fff" } }).png().toBuffer());
    await saveMyReview(m.walletId, m.membershipId, { rating: 5, body: "Good" });
    await db.insert(schema.subscriptionAddons).values({ tenantId: s.shop.id, featureKey: "export" });
    await db.insert(schema.tenantFeatures).values({ tenantId: s.shop.id, featureKey: "export", allowed: true, reason: "Private note" });
    await db.insert(schema.featureInterest).values({ tenantId: s.shop.id, featureKey: "export" });
  }
});

describe("shop isolation", () => {
  it("covers every shop-owned table", () => expect(owned.length).toBe(21));
  it.each(owned.map((t) => [getTableName(t), t] as const))("%s: unfiltered read shows only own rows", async (_, t) => {
    const col = sql<string>`tenant_id`;
    const all = await db.select({ t: col }).from(t);
    expect(new Set(all.map((r) => r.t)).size).toBe(2); // both shops really have rows here
    const seen = await withTenant(a.shop.id, (tx) => tx.select({ t: col }).from(t));
    expect(new Set(seen.map((r) => r.t))).toEqual(new Set([a.shop.id]));
  });
  it("locks every table", async () => {
    const r = await db.execute<{ n: number }>(sql`select count(*)::int n from pg_tables where schemaname='public' and not rowsecurity`);
    expect(r.rows[0]!.n).toBe(0);
  });
  it.each(["admin_log", "platform_admins", "platform_settings"])("keeps %s away from shops and customers", async (table) => {
    for (const role of ["konek_app", "konek_wallet"])
      await expect(db.transaction(async (tx) => { await tx.execute(sql.raw(`set local role ${role}`)); await tx.execute(sql.raw(`select * from ${table}`)); })).rejects.toThrow();
  });
  it("sees nothing without a shop set", async () => {
    const n = await db.transaction(async (tx) => { await tx.execute(sql`set local role konek_app`); return tx.$count(schema.memberships); });
    expect(n).toBe(0);
  });
  it("can't change another shop's rows", async () => {
    const changed = await withTenant(a.shop.id, (tx) => tx.update(schema.memberships).set({ name: "hacked" }).where(eq(schema.memberships.id, mb.membershipId)).returning());
    expect(changed).toHaveLength(0);
  });
  it("can't insert rows for another shop", async () => {
    await expect(withTenant(a.shop.id, (tx) => tx.insert(schema.rewards).values({ tenantId: b.shop.id, name: "x", cost: 1 }))).rejects.toThrow();
  });
  it("can't point at another shop's card", async () => {
    await expect(withTenant(a.shop.id, (tx) => tx.insert(schema.ledgerEntries).values({ tenantId: a.shop.id, membershipId: mb.membershipId, kind: "earn", units: 1, idempotencyKey: key() }))).rejects.toThrow();
  });
  it("can't edit or delete history", async () => {
    await expect(withTenant(a.shop.id, (tx) => tx.update(schema.ledgerEntries).set({ units: 999 }))).rejects.toThrow();
    await expect(withTenant(a.shop.id, (tx) => tx.delete(schema.ledgerEntries))).rejects.toThrow();
  });
  it("can't upgrade its own plan", async () => {
    await expect(withTenant(a.shop.id, (tx) => tx.update(schema.subscriptions).set({ endsAt: null }))).rejects.toThrow();
  });
  it("can't give itself features, or read why an admin decided", async () => {
    await expect(withTenant(a.shop.id, (tx) => tx.insert(schema.subscriptionAddons).values({ tenantId: a.shop.id, featureKey: "levels" }))).rejects.toThrow();
    await expect(withTenant(a.shop.id, (tx) => tx.insert(schema.tenantFeatures).values({ tenantId: a.shop.id, featureKey: "levels", allowed: true, reason: "x" }))).rejects.toThrow();
    await expect(withTenant(a.shop.id, (tx) => tx.insert(schema.planFeatures).values({ planId: "free", featureKey: "levels" }))).rejects.toThrow();
    await expect(withTenant(a.shop.id, (tx) => tx.update(schema.plans).set({ priceCentavos: 1 }))).rejects.toThrow();
    await expect(withTenant(a.shop.id, (tx) => tx.select({ r: schema.tenantFeatures.reason }).from(schema.tenantFeatures))).rejects.toThrow();
  });
  it("restores full access after each transaction", async () => expect(await db.$count(schema.tenants)).toBe(2));
});

describe("wallet isolation", () => {
  it("shows a full card only to its own phone", async () => {
    const card = await withWallet(ma.walletId, (tx) => getCard(tx, ma.membershipId));
    expect(card).toMatchObject({ balance: 10, rewards: [{ cost: 200 }, { cost: 400 }] });
    expect(card!.history).toHaveLength(1);
    expect(await withWallet(ma.walletId, (tx) => getCard(tx, mb.membershipId))).toBeNull();
  });
  it("sees only the plan of shops it holds cards from", async () => {
    for (const t of [schema.subscriptions, schema.subscriptionAddons]) expect(await withWallet(ma.walletId, (tx) => tx.select({ t: t.tenantId }).from(t))).toEqual([{ t: a.shop.id }]);
    expect(await withWallet(ma.walletId, (tx) => tx.select({ t: schema.tenantFeatures.tenantId }).from(schema.tenantFeatures))).toEqual([{ t: a.shop.id }]);
  });
  it("is read-only", async () => {
    await expect(withWallet(ma.walletId, (tx) => tx.update(schema.balances).set({ units: 999 }))).rejects.toThrow();
  });
});
