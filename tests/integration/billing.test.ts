import { eq } from "drizzle-orm";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import * as admin from "@/modules/admin/service";
import { getEntitlements } from "@/modules/billing/entitlements";
import { addMonths, approvePayment, billingState, billingStatus, rejectPayment, submitPayment } from "@/modules/billing/service";
import { earn } from "@/modules/loyalty/service";
import { createWallet, joinShop } from "@/modules/customers/service";
import { verifyPin } from "@/modules/staff/service";
import { freshDb, key, makeMember, makeShop, type TestDb } from "./helpers";

let db: TestDb, receipt: Buffer;
const boss = { userId: "00000000-0000-4000-8000-0000000000ad", email: "admin@test" };
const owner = (s: { shop: { id: string } }) => ({ userId: crypto.randomUUID(), tenantId: s.shop.id });
const sub = async (tenantId: string) => (await db.select().from(schema.subscriptions).where(eq(schema.subscriptions.tenantId, tenantId)))[0]!;
const pay = (s: { shop: { id: string } }, reference: string, extra: Record<string, unknown> = {}) => submitPayment(owner(s), { planId: "starter", months: "3", method: "gcash", reference, ...extra }, receipt);
const DAY = 86_400_000;

beforeAll(async () => {
  db = await freshDb();
  receipt = await sharp({ create: { width: 600, height: 1200, channels: 3, background: "#fff" } }).png().toBuffer();
});

describe("sending a payment", () => {
  it("waits until Konek+ has payment details", async () => {
    await expect(pay(await makeShop("cafe"), "1000")).rejects.toMatchObject({ code: "payments_closed" });
    await expect(admin.saveSettings(boss, { gcashName: "Konek Plus", gcashNumber: "" })).rejects.toMatchObject({ code: "input" });
    await admin.saveSettings(boss, { gcashName: "Konek Plus", gcashNumber: "0917 000 0000" });
    await expect(pay(await makeShop("cafe"), "1001", { method: "bank" })).rejects.toMatchObject({ code: "payments_closed" });
  });
  it("works out the amount itself, and allows one waiting payment per shop", async () => {
    const s = await makeShop("cafe");
    await pay(s, "2000", { amountCentavos: 1 });
    const [p] = await db.select().from(schema.paymentSubmissions).where(eq(schema.paymentSubmissions.tenantId, s.shop.id));
    expect([p!.amountCentavos, p!.months, p!.status]).toEqual([3 * 39_900, 3, "pending"]);
    expect((await sharp(p!.proof).metadata()).format).toBe("webp");
    await expect(pay(s, "2001")).rejects.toMatchObject({ code: "payment_pending" });
    expect((await billingStatus(s.shop.id)).pending?.reference).toBe("2000");
  });
  it("catches the same receipt sent twice, even by another shop or written differently", async () => {
    await pay(await makeShop("cafe"), "AB-12 34");
    await expect(pay(await makeShop("cafe"), "ab1234")).rejects.toMatchObject({ code: "payment_duplicate" });
  });
  it.each([[{ months: "2" }, "Choose how many months."], [{ reference: "12" }, "Enter the reference number from your receipt."], [{ method: "cash" }, "Choose how you paid."]])("refuses %j", async (bad, message) => {
    await expect(pay(await makeShop("cafe"), "3000" + Math.random(), bad)).rejects.toMatchObject({ name: "ZodError", issues: [expect.objectContaining({ message })] });
  });
  it("sells only paid plans that are on sale", async () => {
    for (const planId of ["free", "nope", ""]) await expect(pay(await makeShop("cafe"), "3000" + Math.random(), { planId })).rejects.toMatchObject({ message: "Choose a plan." });
  });
  it("is invisible to other shops, and owners can't approve their own", async () => {
    const [a, b] = [await makeShop("cafe"), await makeShop("cafe")];
    await pay(a, "4000");
    expect(await withTenant(b.shop.id, (tx) => tx.select().from(schema.paymentSubmissions))).toEqual([]);
    await expect(withTenant(a.shop.id, (tx) => tx.update(schema.paymentSubmissions).set({ status: "approved" }))).rejects.toThrow();
    await expect(withTenant(a.shop.id, (tx) => tx.update(schema.subscriptions).set({ planId: "pro" }))).rejects.toThrow();
    await expect(withTenant(a.shop.id, (tx) => tx.update(schema.tenants).set({ suspendedAt: null }))).rejects.toThrow();
  });
});

describe("approving", () => {
  it("extends once, even when approved twice at the same moment", async () => {
    const s = await makeShop("cafe");
    await pay(s, "5000");
    const [p] = await db.select().from(schema.paymentSubmissions).where(eq(schema.paymentSubmissions.tenantId, s.shop.id));
    const now = new Date("2027-01-31T04:00:00Z");
    const results = await Promise.allSettled([approvePayment(boss.userId, p!.id, now), approvePayment(boss.userId, p!.id, now)]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    // A different plan from the trial's starts on the day it's approved.
    expect([(await sub(s.shop.id)).planId, (await sub(s.shop.id)).endsAt?.toISOString(), (await sub(s.shop.id)).isTrial]).toEqual(["starter", "2027-04-30T04:00:00.000Z", false]);
    await expect(rejectPayment(boss.userId, p!.id, "too late")).rejects.toMatchObject({ code: "already_reviewed" });
    const log = await db.select().from(schema.adminLog).where(eq(schema.adminLog.tenantId, s.shop.id));
    expect(log.map((l) => l.action)).toEqual(["payment.approved"]);
  });
  it("adds to the end date when renewing the same plan, keeping trial days", async () => {
    const s = await makeShop("cafe");
    const trialEnd = (await sub(s.shop.id)).endsAt!;
    await pay(s, "6000", { planId: "pro", months: "1" });
    const [p] = await db.select().from(schema.paymentSubmissions).where(eq(schema.paymentSubmissions.tenantId, s.shop.id));
    expect((await approvePayment(boss.userId, p!.id))!.toISOString()).toBe(addMonths(trialEnd, 1).toISOString());
  });
  it("lets a rejected receipt be sent again, and the owner sees why", async () => {
    const s = await makeShop("cafe");
    await pay(s, "7000");
    const [p] = await db.select().from(schema.paymentSubmissions).where(eq(schema.paymentSubmissions.tenantId, s.shop.id));
    await expect(rejectPayment(boss.userId, p!.id, "")).rejects.toMatchObject({ name: "ZodError" });
    await rejectPayment(boss.userId, p!.id, "Amount doesn't match");
    expect((await billingStatus(s.shop.id)).history[0]).toMatchObject({ status: "rejected", note: "Amount doesn't match" });
    await pay(s, "7000");
  });
});

describe("plan dates", () => {
  it("adds calendar months", () => {
    expect(addMonths(new Date("2027-01-31T00:00:00Z"), 1).toISOString()).toBe("2027-02-28T00:00:00.000Z");
    expect(addMonths(new Date("2028-01-31T00:00:00Z"), 1).toISOString()).toBe("2028-02-29T00:00:00.000Z");
    expect(addMonths(new Date("2027-03-15T00:00:00Z"), 12).toISOString()).toBe("2028-03-15T00:00:00.000Z");
  });
  it("gives paid plans 7 days of grace, and trials none", async () => {
    const now = new Date("2027-06-10T00:00:00Z"), ended = (days: number) => new Date(now.getTime() - days * DAY);
    expect([billingState({ endsAt: ended(3), isTrial: false }, now), billingState({ endsAt: ended(8), isTrial: false }, now), billingState({ endsAt: ended(1), isTrial: true }, now)]).toEqual(["grace", "free", "free"]);
    const s = await makeShop("cafe");
    await admin.setPlan(boss, s.shop.id, { planId: "pro", endsOn: "2027-06-07", trial: false, reason: "test" });
    const plan = (when: Date) => withTenant(s.shop.id, async (tx) => (await getEntitlements(tx, s.shop.id, when)).id);
    expect([await plan(now), await plan(new Date("2027-06-15T00:00:00Z"))]).toEqual(["pro", "free"]);
  });
});

describe("admin tools", () => {
  it("pausing a shop stops staff and new customers, but not existing cards, and resuming restores it", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id);
    await expect(admin.setSuspended(boss, s.shop.id, true, "")).rejects.toMatchObject({ name: "ZodError" });
    await admin.setSuspended(boss, s.shop.id, true, "Unpaid for 2 months");
    await expect(earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() })).rejects.toMatchObject({ code: "shop_paused" });
    await expect(joinShop(s.shop.id, (await createWallet()).walletId, { name: "New", phone: "09170000001", privacy: true })).rejects.toMatchObject({ code: "shop_paused" });
    expect((await joinShop(s.shop.id, m.walletId, { name: "Ana", phone: m.phone, privacy: true })).status).toBe("joined");
    expect((await admin.listShops({ filter: "suspended" })).rows.map((r) => r.id)).toContain(s.shop.id);
    await admin.setSuspended(boss, s.shop.id, false, "Paid");
    await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() });
  });
  it("customer lookup needs a reason, stays inside one shop and logs only the last digits", async () => {
    const [a, b] = [await makeShop("cafe"), await makeShop("cafe")];
    const m = await makeMember(a.shop.id, "09171234567");
    await expect(admin.lookupCustomer(boss, a.shop.id, m.phone, " ")).rejects.toMatchObject({ name: "ZodError" });
    expect(await admin.lookupCustomer(boss, a.shop.id, "0917 123 4567", "Owner asked about missing stamps")).toMatchObject({ name: "Ana", units: 0, visits: 0, hasPhone: true });
    expect(await admin.lookupCustomer(boss, b.shop.id, m.phone, "Checking the other shop")).toBeNull();
    const log = await db.select().from(schema.adminLog).where(eq(schema.adminLog.action, "customer.lookup"));
    expect(log.map((l) => l.detail)).toEqual([{ phone: "•••• 4567", found: true, reason: "Owner asked about missing stamps" }, { phone: "•••• 4567", found: false, reason: "Checking the other shop" }]);
    expect(JSON.stringify(log)).not.toContain("1234567");
  });
  it("unlocks a staff PIN and disconnects a phone, only in the named shop", async () => {
    const [a, b] = [await makeShop("cafe"), await makeShop("cafe")];
    for (let i = 0; i < 5; i++) await verifyPin(a.shop.id, a.staffId, "9999").catch(() => {});
    await expect(verifyPin(a.shop.id, a.staffId, "1111")).rejects.toMatchObject({ code: "pin_locked" });
    await expect(admin.unlockStaff(boss, b.shop.id, a.staffId)).rejects.toMatchObject({ code: "not_found" });
    await admin.unlockStaff(boss, a.shop.id, a.staffId);
    expect((await verifyPin(a.shop.id, a.staffId, "1111")).role).toBe("staff");
    await expect(admin.disconnectDevice(boss, b.shop.id, a.device.deviceId)).rejects.toMatchObject({ code: "not_found" });
    await admin.disconnectDevice(boss, a.shop.id, a.device.deviceId);
    await expect(earn(a.staff, { membershipId: (await makeMember(a.shop.id)).membershipId, idempotencyKey: key() })).rejects.toMatchObject({ code: "staff_signed_out" });
  });
  it("shows shop details and totals without customer names", async () => {
    const s = await makeShop("laundry");
    await makeMember(s.shop.id);
    const d = (await admin.shopDetail(s.shop.id))!;
    expect([d.customers, d.state, d.staff.length, d.devices.length]).toEqual([1, "trial", 2, 1]);
    expect(JSON.stringify(d)).not.toContain("Ana");
    const o = await admin.overview();
    expect(o.shops).toBe(await db.$count(schema.tenants));
    expect(o.pendingPayments).toBeGreaterThan(0);
    expect((await admin.listShops({ q: s.shop.name })).rows).toHaveLength(1);
  });
});
