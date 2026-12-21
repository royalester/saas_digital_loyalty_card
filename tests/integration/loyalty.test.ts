import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { getCard } from "@/modules/loyalty/queries";
import { earn, redeem, reverse } from "@/modules/loyalty/service";
import { saveProgram } from "@/modules/programs/service";
import { shopTemplates } from "@/config/shop-templates";
import { freshDb, key, ledgerMatchesBalance, makeMember, makeShop, type TestDb } from "./helpers";

let db: TestDb;
beforeAll(async () => { db = await freshDb(); });
const reward = async (tenantId: string, i = 0) => (await db.select().from(schema.rewards).where(eq(schema.rewards.tenantId, tenantId)).orderBy(schema.rewards.cost))[i]!;
const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n));

describe("laundry: stamps per 8 kg", () => {
  it("24 kg gives 3 stamps, then redeem and undo", async () => {
    const s = await makeShop("laundry"), m = await makeMember(s.shop.id), id = { membershipId: m.membershipId };
    const e = await earn(s.staff, { ...id, quantityMilli: 24_000, idempotencyKey: key() });
    expect(e.balance).toBe(3);
    const r = await reward(s.shop.id);
    await expect(redeem(s.staff, { ...id, rewardId: r.id, idempotencyKey: key() })).rejects.toMatchObject({ code: "not_enough" });
    await earn(s.staff, { ...id, quantityMilli: 40_000, idempotencyKey: key() });
    const used = await redeem(s.staff, { ...id, rewardId: r.id, idempotencyKey: key() });
    expect(used.balance).toBe(0);
    await expect(reverse(s.manager, { ...id, entryId: e.entry.id, reason: "wrong weight", idempotencyKey: key() })).rejects.toMatchObject({ code: "already_spent" });
    await expect(reverse(s.staff, { ...id, entryId: used.entry.id, reason: "mistake", idempotencyKey: key() })).rejects.toMatchObject({ code: "manager_needed" });
    expect((await reverse(s.manager, { ...id, entryId: used.entry.id, reason: "mistake", idempotencyKey: key() })).balance).toBe(8);
    await expect(reverse(s.manager, { ...id, entryId: used.entry.id, reason: "mistake", idempotencyKey: key() })).rejects.toMatchObject({ code: "already_reversed" });
    expect(await ledgerMatchesBalance(db, m.membershipId)).toEqual({ sum: 8, balance: 8, rows: 4 });
  });
  it("needs a real manager above the limit", async () => {
    const s = await makeShop("laundry"), m = await makeMember(s.shop.id), other = await makeShop("laundry");
    const big = { membershipId: m.membershipId, quantityMilli: 80_000 };
    await expect(earn(s.staff, { ...big, idempotencyKey: key() })).rejects.toMatchObject({ code: "needs_approval" });
    await expect(earn(s.staff, { ...big, approvedById: s.staffId, idempotencyKey: key() })).rejects.toMatchObject({ code: "manager_needed" });
    await expect(earn(s.staff, { ...big, approvedById: other.managerId, idempotencyKey: key() })).rejects.toMatchObject({ code: "manager_needed" });
    expect((await earn(s.staff, { ...big, approvedById: s.managerId, idempotencyKey: key() })).balance).toBe(10);
  });
});

describe("cafe: stamps per visit", () => {
  it("a repeated tap stamps once", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id), k = key();
    const all = await Promise.all(Array.from({ length: 20 }, () => earn(s.staff, { membershipId: m.membershipId, idempotencyKey: k })));
    expect(all.filter((r) => !r.repeated)).toHaveLength(1);
    expect(await ledgerMatchesBalance(db, m.membershipId)).toEqual({ sum: 1, balance: 1, rows: 1 });
    const n = await makeMember(s.shop.id);
    await expect(earn(s.staff, { membershipId: n.membershipId, idempotencyKey: k })).rejects.toMatchObject({ code: "key_reused" });
  });
  it("blocks a second stamp too soon, and undo clears the timer", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id), id = { membershipId: m.membershipId };
    const first = await earn(s.staff, { ...id, idempotencyKey: key() });
    await expect(earn(s.staff, { ...id, idempotencyKey: key() })).rejects.toMatchObject({ code: "needs_approval" });
    await reverse(s.manager, { ...id, entryId: first.entry.id, reason: "wrong card", idempotencyKey: key() });
    expect((await earn(s.staff, { ...id, idempotencyKey: key() })).balance).toBe(1);
  });
  it("only one of two redemptions succeeds", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id), id = { membershipId: m.membershipId };
    for (let i = 0; i < 10; i++) await earn(s.staff, { ...id, idempotencyKey: key() }, day(i));
    const r = await reward(s.shop.id);
    const out = await Promise.allSettled([1, 2].map(() => redeem(s.staff, { ...id, rewardId: r.id, idempotencyKey: key() }, day(11))));
    expect(out.map((o) => o.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((await ledgerMatchesBalance(db, m.membershipId)).balance).toBe(0);
  });
});

describe("salon: points and tiers", () => {
  it("reaches Silver after 6 visits and then earns 1.5x", async () => {
    const s = await makeShop("salon"), m = await makeMember(s.shop.id), id = { membershipId: m.membershipId, amountCentavos: 50_000 };
    const got = [];
    for (let i = 0; i < 7; i++) got.push((await earn(s.staff, { ...id, idempotencyKey: key() }, new Date(Date.now() - (10 - i) * 86_400_000))).entry.units);
    expect(got).toEqual([10, 10, 10, 10, 10, 10, 15]);
    expect(await withTenant(s.shop.id, (tx) => getCard(tx, m.membershipId))).toMatchObject({ balance: 75, tier: { name: "Silver" } });
  });
  it("expires unspent points once", async () => {
    const s = await makeShop("salon"), m = await makeMember(s.shop.id), id = { membershipId: m.membershipId };
    await earn(s.staff, { ...id, amountCentavos: 1_250_000, idempotencyKey: key() }, day(0));
    await redeem(s.staff, { ...id, rewardId: (await reward(s.shop.id)).id, idempotencyKey: key() }, day(10));
    expect((await earn(s.staff, { ...id, amountCentavos: 50_000, idempotencyKey: key() }, day(366))).balance).toBe(10);
    expect((await earn(s.staff, { ...id, amountCentavos: 50_000, idempotencyKey: key() }, day(367))).balance).toBe(20);
    const l = await ledgerMatchesBalance(db, m.membershipId);
    expect(l.sum).toBe(l.balance);
  });
});

it("changing the program keeps balances and old versions", async () => {
  const s = await makeShop("laundry"), m = await makeMember(s.shop.id), id = { membershipId: m.membershipId };
  await earn(s.staff, { ...id, quantityMilli: 16_000, idempotencyKey: key() });
  const p = shopTemplates.laundry.program;
  if (p.type !== "quantity_stamp") throw new Error();
  expect((await withTenant(s.shop.id, (tx) => saveProgram(tx, s.shop.id, { ...p, milliPerStamp: 4000 }))).version).toBe(2);
  expect((await earn(s.staff, { ...id, quantityMilli: 8000, idempotencyKey: key() })).balance).toBe(4);
  expect((await withTenant(s.shop.id, (tx) => saveProgram(tx, s.shop.id, shopTemplates.cafe.program))).version).toBe(1);
  expect((await earn(s.staff, { ...id, idempotencyKey: key() }, new Date(Date.now() + 3_600_000))).balance).toBe(5);
});
