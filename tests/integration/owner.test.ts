import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { createWallet, joinShop } from "@/modules/customers/service";
import { earn, redeem, reverse } from "@/modules/loyalty/service";
import * as owners from "@/modules/owners/service";
import { getActiveProgram } from "@/modules/programs/queries";
import { customers, exportCustomers, manilaToday, overview } from "@/modules/reports/queries";
import { verifyPin } from "@/modules/staff/service";
import { freshDb, key, makeMember, makeShop, type TestDb } from "./helpers";

let db: TestDb, a: Awaited<ReturnType<typeof makeShop>>, b: typeof a;
const owner = (s: typeof a) => ({ userId: crypto.randomUUID(), tenantId: s.shop.id });
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
beforeAll(async () => { db = await freshDb(); [a, b] = [await makeShop("laundry"), await makeShop("laundry")]; });

describe("program form", () => {
  const q = { type: "quantity_stamp", unitLabel: "kg", perStamp: "7.5", maxQuantity: "50", expiryDays: "" };
  it("reads all three types exactly", () => {
    expect(owners.parseProgramForm(q)).toMatchObject({ milliPerStamp: 7500, maxMilli: 50_000, expiryDays: null });
    expect(owners.parseProgramForm({ type: "spend_points", pesoPerPoint: "49.75", maxPeso: "20,000" })).toMatchObject({ centavosPerPoint: 4975, maxCentavos: 2_000_000 });
    expect(owners.parseProgramForm({ type: "visit_stamp", stampsPerVisit: "2", minMinutesBetween: "15" })).toMatchObject({ stampsPerVisit: 2, minMinutesBetween: 15 });
  });
  it.each([{ perStamp: "0" }, { perStamp: "" }, { unitLabel: " " }, { maxQuantity: "5" }, { expiryDays: "-1" }, { minMinutesBetween: "1.5" }, { type: "other" }])("rejects %j", (bad) => expect(() => owners.parseProgramForm({ ...q, ...bad })).toThrow());
});

describe("owner changes", () => {
  it("affect only their own shop", async () => {
    await owners.updateProgram(owner(a), owners.parseProgramForm({ type: "visit_stamp" }));
    const type = (s: typeof a) => withTenant(s.shop.id, async (tx) => (await getActiveProgram(tx, s.shop.id)).config.type);
    expect([await type(a), await type(b)]).toEqual(["visit_stamp", "quantity_stamp"]);
    await owners.removeStaff(owner(a), b.staffId);
    expect((await verifyPin(b.shop.id, b.staffId, "1111")).role).toBe("staff");
  });
  it("keep at least one reward", async () => {
    const o = owner(a), list = () => db.select().from(schema.rewards).where(eq(schema.rewards.tenantId, a.shop.id));
    const [only] = await list();
    await expect(owners.retireReward(o, only!.id)).rejects.toMatchObject({ code: "last_reward" });
    await owners.addReward(o, { name: "Free fold", cost: "3" });
    await owners.retireReward(o, only!.id);
    expect((await list()).filter((r) => r.active).map((r) => r.name)).toEqual(["Free fold"]);
    await expect(owners.addReward(o, { name: "Bad", cost: "0" })).rejects.toThrow();
  });
  it("a new PIN unlocks the person", async () => {
    for (let i = 0; i < 5; i++) await verifyPin(b.shop.id, b.staffId, "0000").catch(() => {});
    await owners.resetPin(owner(b), b.staffId, "4321");
    expect((await verifyPin(b.shop.id, b.staffId, "4321")).id).toBe(b.staffId);
  });
  it("design keeps other options and refuses odd values", async () => {
    await db.update(schema.tenants).set({ themeOptions: { photoUrl: "x" } }).where(eq(schema.tenants.id, a.shop.id));
    await owners.updateDesign(owner(a), { name: "New name", themeId: "linya", accent: "#112233" });
    const [s] = await db.select().from(schema.tenants).where(eq(schema.tenants.id, a.shop.id));
    expect(s).toMatchObject({ name: "New name", slug: a.shop.slug, themeOptions: { photoUrl: "x", accent: "#112233" } });
    await expect(owners.updateDesign(owner(a), { name: "New name", themeId: "nope" })).rejects.toThrow();
    await expect(owners.updateDesign(owner(a), { name: "New name", themeId: "linya", accent: "red" })).rejects.toThrow();
  });
});

describe("reports", () => {
  it("count visits, repeats, undone entries and quiet customers correctly", async () => {
    const s = await makeShop("laundry"), kg = (m: string, at: Date) => earn(s.staff, { membershipId: m, quantityMilli: 64_000, approvedById: s.managerId, idempotencyKey: key() }, at);
    const [regular, once, quiet] = [await makeMember(s.shop.id), await makeMember(s.shop.id), await makeMember(s.shop.id)];
    await kg(regular.membershipId, daysAgo(5)); await kg(regular.membershipId, new Date());
    await kg(once.membershipId, daysAgo(3));
    const wrong = await kg(once.membershipId, daysAgo(2));
    await reverse(s.manager, { membershipId: once.membershipId, entryId: wrong.entry.id, reason: "wrong card", idempotencyKey: key() });
    await kg(quiet.membershipId, daysAgo(45));
    const [r] = await db.select().from(schema.rewards).where(eq(schema.rewards.tenantId, s.shop.id));
    await redeem(s.staff, { membershipId: regular.membershipId, rewardId: r!.id, idempotencyKey: key() });
    expect(await overview(s.shop.id)).toMatchObject({ members: 3, today: 1, visits: 3, visitors: 2, repeat: 1, redeemed: 1, lapsed: 1 });
    expect((await customers(s.shop.id, { inactiveDays: 30 })).rows.map((c) => c.id)).toEqual([quiet.membershipId]);
    expect((await customers(s.shop.id, { inactiveDays: 60 })).rows).toEqual([]);
  });
  it("search is safe, and only consenting customers can be texted", async () => {
    const s = await makeShop("cafe"), join = async (name: string, phone: string, marketing: boolean) => joinShop(s.shop.id, (await createWallet()).walletId, { name, phone, privacy: true, marketing });
    await join("Ana", "09175550188", true); await join("Ben", "09175550199", false);
    const find = async (search: string) => (await customers(s.shop.id, { search })).rows.map((c) => [c.name, c.canText]);
    expect(await find("ana")).toEqual([["Ana", true]]);
    expect(await find("0917 555 0199")).toEqual([["Ben", false]]);
    expect(await find("%")).toEqual([]);
    expect(await find("' or 1=1 --")).toEqual([]);
  });
  it("export the filtered list with a readable header, and log who took it", async () => {
    const s = await makeShop("salon"), join = async (name: string, phone: string, marketing: boolean) => joinShop(s.shop.id, (await createWallet()).walletId, { name, phone, privacy: true, marketing });
    await join("=cmd()", "09175550111", true); await join("Lea", "09175550122", false);
    const all = await exportCustomers(s.shop.id, {}, "owner:test");
    expect(all[0]).toEqual(["Name", "Mobile number", "Points", "Joined", "Last visit", "Agreed to offers"]);
    expect(all.slice(1).map((r) => [r[0], r[1], r[2], r[4], r[5]])).toEqual([["Lea", "0917 555 0122", 0, "", "No"], ["=cmd()", "0917 555 0111", 0, "", "Yes"]]);
    expect(all[1]![3]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(await exportCustomers(s.shop.id, { search: "lea" }, "owner:test")).toHaveLength(2);
    expect(await exportCustomers(a.shop.id, { search: "lea" }, "owner:test")).toHaveLength(1); // another shop: header only
    const log = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.tenantId, s.shop.id));
    expect(log.filter((l) => l.action === "customers.exported").map((l) => l.detail)).toEqual([{ count: 2, search: null, inactiveDays: null }, { count: 1, search: "lea", inactiveDays: null }]);
  });
  it("today starts at midnight in Manila", () => {
    expect(manilaToday(Date.parse("2026-12-21T15:59:00Z")).toISOString()).toBe("2026-12-20T16:00:00.000Z");
    expect(manilaToday(Date.parse("2026-12-21T16:00:00Z")).toISOString()).toBe("2026-12-21T16:00:00.000Z");
  });
});
