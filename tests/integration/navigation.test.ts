import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { translateError } from "@/i18n/errors";
import { adminLogPage, needsAttention, searchShops, setSuspended } from "@/modules/admin/service";
import { SAMPLE_ADMIN } from "@/lib/admin-session";
import { createWallet, joinShop } from "@/modules/customers/service";
import { earn, redeem, reverseByOwner } from "@/modules/loyalty/service";
import { customerDetail, customers, findCustomers, staffToday } from "@/modules/reports/queries";
import { freshDb, key, makeShop, type TestDb } from "./helpers";

let db: TestDb, a: Awaited<ReturnType<typeof makeShop>>, b: typeof a;
const join = async (tenantId: string, name: string, phone: string) => {
  const r = await joinShop(tenantId, (await createWallet()).walletId, { name, phone, privacy: true });
  if (r.status !== "joined") throw new Error(r.status);
  return r.membershipId;
};
let ana: string, anaB: string, ben: string;
beforeAll(async () => {
  db = await freshDb();
  [a, b] = [await makeShop("cafe", "Kape Uno"), await makeShop("cafe", "Kape Dos")];
  ana = await join(a.shop.id, "Ana Reyes", "09170000101");
  ben = await join(a.shop.id, "Ben Cruz", "09170000202");
  anaB = await join(b.shop.id, "Ana Lim", "09170000303");
});

describe("counter search", () => {
  const find = (tenantId: string, q: string, strict = true) => withTenant(tenantId, (tx) => findCustomers(tx, tenantId, q, strict));
  it("finds by name, by the last 4 digits and by the start of the number", async () => {
    expect((await find(a.shop.id, "ana")).map((r) => r.id)).toEqual([ana]);
    expect((await find(a.shop.id, "0202")).map((r) => r.id)).toEqual([ben]);
    expect((await find(a.shop.id, "0917 000 0101")).map((r) => r.id)).toEqual([ana]);
    expect((await find(a.shop.id, "09170000")).map((r) => r.id).sort()).toEqual([ana, ben].sort());
  });
  it("never shows another shop's customers", async () => {
    expect((await find(a.shop.id, "Ana")).map((r) => r.id)).not.toContain(anaB);
    expect(await find(a.shop.id, "0303")).toEqual([]);
  });
  it("asks the counter for at least 2 letters or 4 digits", async () => {
    for (const q of ["a", "01", "123", " ", "%"]) await expect(find(a.shop.id, q), q).rejects.toMatchObject({ code: "input" });
    expect(await find(a.shop.id, "a", false)).toHaveLength(1);
  });
  it("treats odd characters as plain text", async () => {
    for (const q of ["%%", "__", "an'a", "😀😀", "\\\\"]) expect(await find(a.shop.id, q, false), q).toEqual([]);
  });
  it("returns at most 8", async () => {
    for (let i = 0; i < 10; i++) await join(b.shop.id, `Many ${i}`, `0918000${String(i).padStart(4, "0")}`);
    expect(await find(b.shop.id, "many")).toHaveLength(8);
  });
});

describe("today at the counter", () => {
  it("counts this person's visits and lists their latest customers, newest first", async () => {
    await earn(a.staff, { membershipId: ana, idempotencyKey: key() });
    await earn(a.manager, { membershipId: ben, idempotencyKey: key() });
    await earn(a.staff, { membershipId: ben, idempotencyKey: key(), approvedById: a.managerId });
    const mine = await withTenant(a.shop.id, (tx) => staffToday(tx, a.shop.id, a.staffId));
    expect(mine.visits).toBe(2);
    expect(mine.recent.map((r) => r.name)).toEqual(["Ben Cruz", "Ana Reyes"]);
  });
});

describe("owner customer page and filters", () => {
  const owner = () => ({ userId: crypto.randomUUID(), tenantId: a.shop.id });
  it("shows history with who gave each stamp, and only for the owner's shop", async () => {
    const d = await customerDetail(a.shop.id, ana);
    expect(d).toMatchObject({ visits: 1, card: { name: "Ana Reyes" } });
    expect(d!.history[0]).toMatchObject({ kind: "earn", staff: "Staff" });
    expect(await customerDetail(a.shop.id, anaB)).toBeNull();
  });
  it("lets the owner undo with a reason, saved in the shop's log", async () => {
    const o = owner();
    const [entry] = (await customerDetail(a.shop.id, ana))!.history;
    await expect(reverseByOwner(o, { membershipId: ana, entryId: entry!.id, reason: "x", idempotencyKey: key() })).rejects.toMatchObject({ code: "reason_needed" });
    const done = await reverseByOwner(o, { membershipId: ana, entryId: entry!.id, reason: "Wrong customer", idempotencyKey: key() });
    expect([done.balance, done.entry.staffId]).toEqual([0, null]);
    const logged = await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.action, "entry.reversed"));
    expect(logged).toMatchObject([{ actor: `owner:${o.userId}`, tenantId: a.shop.id }]);
    await expect(reverseByOwner({ userId: o.userId, tenantId: b.shop.id }, { membershipId: ana, entryId: entry!.id, reason: "Wrong shop", idempotencyKey: key() })).rejects.toMatchObject({ code: "card_missing" });
  });
  it("filters customers with a reward ready and sorts by visits", async () => {
    for (let i = 0; i < 10; i++) await earn(a.staff, { membershipId: ben, idempotencyKey: key(), approvedById: a.managerId });
    const ready = await customers(a.shop.id, { ready: true });
    expect(ready.rows.map((r) => r.id)).toEqual([ben]);
    const byVisits = await customers(a.shop.id, { sort: "visits" });
    expect(byVisits.rows[0]!.id).toBe(ben);
    const { rewards } = schema;
    const [r] = await db.select().from(rewards).where(eq(rewards.tenantId, a.shop.id));
    await redeem(a.staff, { membershipId: ben, rewardId: r!.id, idempotencyKey: key() });
  });
});

describe("admin", () => {
  it("lists what needs attention: payments, ending trials and paused shops", async () => {
    await db.update(schema.subscriptions).set({ endsAt: new Date(Date.now() + 86_400_000) }).where(eq(schema.subscriptions.tenantId, a.shop.id));
    await setSuspended(SAMPLE_ADMIN, b.shop.id, true, "Testing a pause");
    const todo = await needsAttention();
    expect(todo.trialsEnding.map((s) => s.name)).toContain("Kape Uno");
    expect(todo.paused).toMatchObject([{ name: "Kape Dos", reason: "Testing a pause" }]);
    expect(todo.payments).toBe(0);
    await setSuspended(SAMPLE_ADMIN, b.shop.id, false, "Done testing");
  });
  it("searches shops but never customers", async () => {
    expect((await searchShops("kape")).map((s) => s.name)).toEqual(["Kape Dos", "Kape Uno"]);
    expect(await searchShops("Ana Reyes")).toEqual([]);
    await expect(searchShops("k")).rejects.toMatchObject({ code: "input" });
  });
  it("pages and filters the admin log", async () => {
    expect((await adminLogPage({ group: "shops" })).rows.map((r) => r.action)).toEqual(["shop.resumed", "shop.suspended"]);
    expect((await adminLogPage({ group: "payments" })).rows).toEqual([]);
  });
});

describe("Filipino messages", () => {
  it("translates known messages, fills in numbers, and falls back to English", () => {
    expect(translateError("Wrong PIN.", "fil")).toBe("Mali ang PIN.");
    expect(translateError("This reward needs 10. The card has 3.", "fil")).toBe("Kailangan ng reward na ito ang 10. 3 lang ang nasa card.");
    expect(translateError("Something new.", "fil")).toBe("Something new.");
    expect(translateError("Wrong PIN.", "en")).toBe("Wrong PIN.");
  });
});
