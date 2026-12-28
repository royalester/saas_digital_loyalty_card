/** Proves the safety rules on the real Supabase database. Uses two throwaway shops and always removes them. */
import assert from "node:assert/strict";
import { and, eq, inArray, sql } from "drizzle-orm";
process.loadEnvFile(".env.supabase.local");
process.env.APP_SECRET ??= "check-only-secret-check-only-secret-0000";
const { closeDb, systemDb } = await import("../src/db/client");
const s = await import("../src/db/schema");
const { withTenant } = await import("../src/db/with-tenant");
const { createShop } = await import("../src/modules/tenants/service");
const { createWallet, joinShop } = await import("../src/modules/customers/service");
const { addStaff, createPairing, pairDevice } = await import("../src/modules/staff/service");
const { earn, redeem } = await import("../src/modules/loyalty/service");

const db = await systemDb();
const shops: string[] = [], wallets: string[] = [];
const ok = (t: string) => console.log("  ok  " + t);
try {
  const make = async (name: string) => {
    const { shop, branch } = await createShop({ name, shopType: "milktea", ownerUserId: crypto.randomUUID() });
    shops.push(shop.id);
    const staffId = await addStaff(shop.id, { name: "Check", pin: "0000" });
    const { deviceId } = await pairDevice(await createPairing(shop.id, branch.id, "Check"));
    const w = await createWallet();
    wallets.push(w.walletId);
    const m = await joinShop(shop.id, w.walletId, { name: "Check", phone: "09175550100", privacy: true });
    assert(m.status === "joined");
    return { actor: { tenantId: shop.id, staffId, deviceId }, card: m.membershipId };
  };
  const [a, b] = [await make("zz check a"), await make("zz check b")];

  const key = crypto.randomUUID();
  const same = await Promise.all(Array.from({ length: 20 }, () => earn(a.actor, { membershipId: a.card, quantityMilli: 1000, idempotencyKey: key })));
  assert.equal(same.filter((r) => !r.repeated).length, 1);
  ok("20 identical taps at once add one stamp");
  // allSettled: if one fails, the rest still finish before cleanup starts.
  const nine = await Promise.allSettled(Array.from({ length: 9 }, () => earn(a.actor, { membershipId: a.card, quantityMilli: 1000, idempotencyKey: crypto.randomUUID() })));
  assert.deepEqual(nine.filter((r) => r.status === "rejected"), []);
  const [reward] = await db.select().from(s.rewards).where(eq(s.rewards.tenantId, a.actor.tenantId));
  const two = await Promise.allSettled([1, 2].map(() => redeem(a.actor, { membershipId: a.card, rewardId: reward!.id, idempotencyKey: crypto.randomUUID() })));
  assert.deepEqual(two.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
  ok("two claims at once give one reward");
  const [sum] = await db.select({ n: sql<number>`sum(units)::int` }).from(s.ledgerEntries).where(eq(s.ledgerEntries.membershipId, a.card));
  const [bal] = await db.select().from(s.balances).where(eq(s.balances.membershipId, a.card));
  assert.deepEqual([sum!.n, bal!.units], [0, 0]);
  ok("the balance matches the history");

  const seen = await Promise.all(Array.from({ length: 20 }, async (_, i) => { const t = (i % 2 ? a : b).actor.tenantId; return (await withTenant(t, (tx) => tx.select({ t: s.memberships.tenantId }).from(s.memberships))).every((r) => r.t === t); }));
  assert(seen.every(Boolean));
  ok("shops stay separate while sharing connections");
  await assert.rejects(withTenant(a.actor.tenantId, (tx) => tx.update(s.ledgerEntries).set({ units: 99 })));
  ok("history can't be edited");

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  for (const t of ["memberships", "staff", "tenants", "wallet_sessions", "ledger_entries", "plans", "shop_images", "payment_submissions", "platform_admins", "platform_settings", "admin_log", "features", "plan_features", "subscription_addons", "tenant_features", "feature_interest"]) {
    const r = await fetch(`${base}/rest/v1/${t}?select=*&limit=1`, { headers: { apikey: anon, Authorization: `Bearer ${anon}` } });
    const body = await r.text();
    assert(!r.ok || body === "[]", `${t} is readable from the public API`);
  }
  ok("the public Supabase API shows no data");
  const t0 = performance.now();
  await earn(b.actor, { membershipId: b.card, quantityMilli: 1000, idempotencyKey: crypto.randomUUID() });
  console.log(`  one stamp took ${Math.round(performance.now() - t0)} ms from this computer`);
} catch (e) {
  console.error("  FAILED:", e);
  process.exitCode = 1;
} finally {
  if (shops.length) await db.delete(s.tenants).where(and(inArray(s.tenants.id, shops)));
  if (wallets.length) await db.delete(s.wallets).where(inArray(s.wallets.id, wallets));
  console.log("  throwaway shops left behind:", await db.$count(s.tenants, sql`name like 'zz check%'`));
  await closeDb();
}
