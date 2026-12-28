import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { decideAccess, type FeatureKey } from "@/config/features";
import * as schema from "@/db/schema";
import { withTenant, withWallet } from "@/db/with-tenant";
import * as admin from "@/modules/admin/service";
import { shopAccess } from "@/modules/billing/entitlements";
import { forDays, quote } from "@/modules/billing/quote";
import { approvePayment, billingStatus, submitPayment } from "@/modules/billing/service";
import * as offer from "@/modules/features/admin";
import { lockedOffer, saveInterest } from "@/modules/features/service";
import { getCard } from "@/modules/loyalty/queries";
import { earn, redeem } from "@/modules/loyalty/service";
import { setShopImage } from "@/modules/media/service";
import { addTier, removeStaff, updateDesign } from "@/modules/owners/service";
import { exportCustomers } from "@/modules/reports/queries";
import { decideReview, deleteMyReview, myReview, publicReviews, reviewsForOwner, saveMyReview } from "@/modules/reviews/service";
import { addStaff } from "@/modules/staff/service";
import { findShopLook } from "@/modules/tenants/service";
import { freshDb, key, makeMember, makeShop, type TestDb } from "./helpers";

let db: TestDb, picture: Buffer, ref = 0;
const DAY = 86_400_000, NOW = new Date("2027-03-01T04:00:00Z"), inDays = (n: number) => new Date(NOW.getTime() + n * DAY);
const boss = { userId: "00000000-0000-4000-8000-0000000000ad", email: "admin@test" };
type Shop = Awaited<ReturnType<typeof makeShop>>;
const owner = (s: Shop) => ({ tenantId: s.shop.id, userId: crypto.randomUUID() });
const access = (s: Shop, now?: Date) => withTenant(s.shop.id, (tx) => shopAccess(tx, s.shop.id, now));
const onPlan = async (s: Shop, planId: string, endsAt: Date | null = null) => { await db.update(schema.subscriptions).set({ planId, endsAt, isTrial: false }).where(eq(schema.subscriptions.tenantId, s.shop.id)); return s; };
const planForm = async (id: string, change: Record<string, unknown> = {}) => {
  const p = (await offer.catalogue()).plans.find((x) => x.id === id)!;
  return { name: p.name, price: String(p.priceCentavos / 100), maxMembers: String(p.maxMembers ?? ""), maxStaff: String(p.maxStaff ?? ""), features: p.features, ...change };
};
const buy = async (s: Shop, form: Record<string, unknown>, now = NOW) => {
  const id = await submitPayment(owner(s), { method: "gcash", reference: `FEAT${++ref}000`, months: "1", planId: "starter", ...form }, picture, now);
  const [row] = await db.select().from(schema.paymentSubmissions).where(eq(schema.paymentSubmissions.id, id));
  return row!;
};
const reset = async () => {
  await db.delete(schema.planFeatures);
  await db.insert(schema.planFeatures).values([["starter", "designs"], ["pro", "designs"], ["pro", "reviews"], ["pro", "levels"], ["pro", "export"], ...["free", "starter", "pro"].flatMap((p) => ["along", "reminders", "details"].map((k) => [p, k]))].map(([planId, k]) => ({ planId: planId!, featureKey: k as FeatureKey })));
  await db.update(schema.features).set({ enabled: true });
  for (const k of ["reviews", "levels", "export"] as const) await db.update(schema.features).set({ sellable: true, priceCentavos: 9900 }).where(eq(schema.features.key, k));
};

beforeAll(async () => {
  db = await freshDb();
  picture = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#fff" } }).png().toBuffer();
  await db.insert(schema.platformSettings).values({ key: "payment", value: { gcashName: "K", gcashNumber: "0917" } });
});
beforeEach(reset);

describe("who can use what", () => {
  it("applies the rules in order", () => {
    const f = { enabled: true, override: null, inPlan: false, addon: false };
    expect([
      decideAccess({ ...f, enabled: false, override: true, inPlan: true, addon: true }), decideAccess({ ...f, override: false, inPlan: true, addon: true }),
      decideAccess({ ...f, override: true }), decideAccess({ ...f, inPlan: true }), decideAccess({ ...f, addon: true }), decideAccess(f),
    ]).toEqual(["off", "blocked", "allowed", "plan", "addon", "locked"]);
  });
  it("starts with the agreed table, and a trial gets everything in Pro", async () => {
    const s = await makeShop("cafe"), everyone = { along: "plan", reminders: "plan", details: "plan" };
    expect(await access(s)).toEqual({ designs: "plan", reviews: "plan", levels: "plan", export: "plan", ...everyone });
    expect(await access(await onPlan(s, "starter"))).toEqual({ designs: "plan", reviews: "locked", levels: "locked", export: "locked", ...everyone });
    expect(await access(await onPlan(s, "free"))).toEqual({ designs: "locked", reviews: "locked", levels: "locked", export: "locked", ...everyone });
    const plans = (await offer.catalogue()).plans.map((p) => [p.id, p.priceCentavos, p.maxMembers, p.maxStaff]);
    expect(plans).toEqual([["free", 0, 50, 2], ["starter", 39_900, 500, 5], ["pro", 79_900, null, null]]);
  });
  it("keeps paid features through the 7 days of grace, then locks them", async () => {
    const s = await onPlan(await makeShop("cafe"), "starter", NOW);
    await db.insert(schema.subscriptionAddons).values({ tenantId: s.shop.id, featureKey: "levels" });
    expect((await access(s, inDays(6))).levels).toBe("addon");
    expect(await access(s, inDays(8))).toMatchObject({ levels: "locked", designs: "locked" });
  });
});

describe("the server locks", () => {
  it("levels: no bonus, nothing new, and the saved ones return after an upgrade", async () => {
    const s = await makeShop("salon"), m = await makeMember(s.shop.id), at = (n: number) => new Date(Date.now() - n * DAY);
    for (let i = 7; i > 1; i--) await earn(s.staff, { membershipId: m.membershipId, amountCentavos: 50_000, idempotencyKey: key() }, at(i));
    const tier = async () => (await withWallet(m.walletId, (tx) => getCard(tx, m.membershipId)))!.tier?.name ?? null;
    expect(await tier()).toBe("Silver");
    await onPlan(s, "starter");
    expect(await tier()).toBeNull();
    expect((await earn(s.staff, { membershipId: m.membershipId, amountCentavos: 50_000, idempotencyKey: key() })).entry.units).toBe(10);
    await expect(addTier(owner(s), { name: "Platinum", minVisits: "20", multiplier: "3" })).rejects.toMatchObject({ code: "feature_locked" });
    await onPlan(s, "pro");
    expect((await earn(s.staff, { membershipId: m.membershipId, amountCentavos: 50_000, idempotencyKey: key() })).entry.units).toBe(15);
  });
  it("designs: customers see the basic design, and the shop's choice is kept", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id), o = owner(s);
    await updateDesign(o, { name: "Kape", themeId: "linya", accent: "#112233" });
    await setShopImage(o, "photo", picture);
    await onPlan(s, "free");
    const card = async () => (await withWallet(m.walletId, (tx) => getCard(tx, m.membershipId)))!.shop;
    for (const look of [await card(), (await findShopLook(s.shop.slug))!]) expect([look.themeId, look.themeOptions]).toEqual(["karatula", { accent: "#112233" }]);
    await expect(updateDesign(o, { name: "Kape", themeId: "resibo" })).rejects.toMatchObject({ code: "feature_locked" });
    await expect(setShopImage(o, "photo", picture)).rejects.toMatchObject({ code: "feature_locked" });
    await setShopImage(o, "logo", picture);
    await updateDesign(o, { name: "Kape Dos", themeId: "karatula", accent: "#445566" });
    await onPlan(s, "starter");
    expect(await card()).toMatchObject({ name: "Kape Dos", themeId: "linya", themeOptions: { accent: "#445566", photoUrl: expect.any(String), logoUrl: expect.any(String) } });
  });
  it("reviews: hidden and closed, but the writer can still delete theirs", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id), o = owner(s);
    await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() });
    await saveMyReview(m.walletId, m.membershipId, { rating: 5, body: "Sulit" });
    const id = (await reviewsForOwner(o, "pending")).rows[0]!.id;
    await decideReview(o, id, true);
    await onPlan(s, "starter");
    expect(await publicReviews(s.shop.id)).toMatchObject({ open: false, total: 0, average: null, rows: [] });
    await expect(saveMyReview(m.walletId, m.membershipId, { rating: 1 })).rejects.toMatchObject({ code: "reviews_closed" });
    await expect(decideReview(o, id, false)).rejects.toMatchObject({ code: "feature_locked" });
    await onPlan(s, "pro");
    expect((await publicReviews(s.shop.id)).total).toBe(1);
    await onPlan(s, "starter");
    await deleteMyReview(m.walletId, m.membershipId);
    expect(await myReview(m.walletId, m.membershipId)).toEqual({ open: false, canReview: false, review: null });
  });
  it("download is refused, and rewards can always be claimed", async () => {
    const s = await onPlan(await makeShop("cafe"), "free"), m = await makeMember(s.shop.id);
    await expect(exportCustomers(s.shop.id, {}, "owner:x")).rejects.toMatchObject({ code: "feature_locked" });
    for (let i = 10; i > 0; i--) await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() }, new Date(Date.now() - i * DAY));
    const [reward] = await db.select().from(schema.rewards).where(eq(schema.rewards.tenantId, s.shop.id));
    expect((await redeem(s.staff, { membershipId: m.membershipId, rewardId: reward!.id, idempotencyKey: key() })).balance).toBe(0);
  });
  it("staff: over the limit nobody is removed, but nobody can be added", async () => {
    const s = await makeShop("cafe"); // two people
    const third = await addStaff(s.shop.id, { name: "Third", pin: "3333" });
    await onPlan(s, "free");
    await expect(addStaff(s.shop.id, { name: "Fourth", pin: "4444" })).rejects.toMatchObject({ code: "plan_staff" });
    expect(await db.$count(schema.staff, and(eq(schema.staff.tenantId, s.shop.id), eq(schema.staff.active, true)))).toBe(3);
    await removeStaff(owner(s), third);
    await removeStaff(owner(s), s.managerId);
    const both = await Promise.allSettled([addStaff(s.shop.id, { name: "A", pin: "5555" }), addStaff(s.shop.id, { name: "B", pin: "6666" })]);
    expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });
});

describe("prices", () => {
  it("charges part of a month by the day, to the nearest peso", () => {
    expect([forDays(9900, 0), forDays(9900, 1), forDays(9900, 30), forDays(9900, 365)]).toEqual([0, 300, 9800, 118_800]);
    const plan = { key: "starter", name: "Starter", centavos: 39_900 }, a = [{ key: "levels", name: "Levels", centavos: 9900 }];
    expect(quote({ kind: "plan", plan, months: 3, addons: a, daysLeft: 0, covered: {} }).total).toBe(3 * 49_800);
    expect(quote({ kind: "plan", plan, months: 1, addons: a, daysLeft: 10, covered: { levels: 10 } }).total).toBe(49_800);
    expect(quote({ kind: "plan", plan, months: 1, addons: a, daysLeft: 10, covered: {} }).items[1]).toMatchObject({ centavos: 9900 + 3300, days: 10 });
    expect(quote({ kind: "addons", plan, months: 0, addons: a, daysLeft: 10, covered: { levels: 4 } }).total).toBe(forDays(9900, 6));
  });
  it("buys a plan with an add-on in one payment", async () => {
    const s = await makeShop("cafe"), p = await buy(s, { addons: ["levels"], months: "3", shown: "149400" });
    expect(p).toMatchObject({ kind: "plan", amountCentavos: 149_400, shownCentavos: null, items: [{ kind: "plan", centavos: 119_700 }, { kind: "addon", key: "levels", centavos: 29_700 }] });
    await approvePayment(boss.userId, p.id, NOW);
    expect(await access(s, inDays(1))).toMatchObject({ levels: "addon", reviews: "locked" });
  });
  it("adds a feature midway for only the days left, ending with the plan", async () => {
    const s = await onPlan(await makeShop("cafe"), "starter", inDays(10)), p = await buy(s, { kind: "addons", addons: ["reviews"] });
    expect(p).toMatchObject({ kind: "addons", months: 0, amountCentavos: 3300 });
    expect(await approvePayment(boss.userId, p.id, NOW)).toEqual(inDays(10));
    expect([(await access(s, inDays(9))).reviews, (await access(s, inDays(18))).reviews]).toEqual(["addon", "locked"]);
    await expect(buy(s, { kind: "addons", addons: ["reviews"] })).rejects.toMatchObject({ code: "addon_unavailable" });
  });
  it("an add-on left out of an early renewal runs to the end of what was paid", async () => {
    const s = await onPlan(await makeShop("cafe"), "starter", inDays(10));
    await db.insert(schema.subscriptionAddons).values([{ tenantId: s.shop.id, featureKey: "levels" }, { tenantId: s.shop.id, featureKey: "export" }]);
    const p = await buy(s, { addons: ["export"] });
    expect(p.amountCentavos).toBe(39_900 + 9_900);
    await approvePayment(boss.userId, p.id, NOW);
    expect(await access(s, inDays(9))).toMatchObject({ levels: "addon", export: "addon" });
    expect(await access(s, inDays(11))).toMatchObject({ levels: "locked", export: "addon" });
  });
  it("refuses add-ons that are included, not sold, off, unknown, or have no paid plan under them", async () => {
    const s = await makeShop("cafe");
    for (const form of [{ planId: "pro", addons: ["levels"] }, { addons: ["designs"] }, { addons: ["nope"] }]) await expect(buy(s, form)).rejects.toMatchObject({ code: "addon_unavailable" });
    await db.update(schema.features).set({ enabled: false }).where(eq(schema.features.key, "levels"));
    await expect(buy(s, { addons: ["levels"] })).rejects.toMatchObject({ code: "addon_unavailable" });
    await expect(buy(s, { kind: "addons", addons: ["reviews"] })).rejects.toMatchObject({ code: "addon_needs_plan" }); // still on trial
    await expect(buy(await onPlan(s, "free"), { kind: "addons", addons: ["reviews"] })).rejects.toMatchObject({ code: "addon_needs_plan" });
  });
  it("won't approve an add-on once the plan under it is over", async () => {
    const s = await onPlan(await makeShop("cafe"), "starter", inDays(2)), p = await buy(s, { kind: "addons", addons: ["reviews"] });
    await expect(approvePayment(boss.userId, p.id, inDays(3))).rejects.toMatchObject({ code: "addon_plan_over" });
    expect((await billingStatus(s.shop.id, NOW)).pending?.id).toBe(p.id); // still waiting, so it can be rejected
  });
  it("a price change leaves sent payments alone and flags a total the owner didn't see", async () => {
    const s = await makeShop("cafe"), sent = await buy(s, {});
    await offer.savePlan(boss, "starter", await planForm("starter", { price: "449" }));
    expect((await billingStatus(s.shop.id)).pending?.amountCentavos).toBe(sent.amountCentavos);
    expect(await buy(await makeShop("cafe"), { shown: "39900" })).toMatchObject({ amountCentavos: 44_900, shownCentavos: 39_900 });
    await offer.savePlan(boss, "starter", await planForm("starter", { price: "399" }));
  });
});

describe("admin settings", () => {
  it("counts the shops a change affects before saving, and logs the change", async () => {
    const s = await onPlan(await makeShop("cafe"), "pro"), form = await planForm("pro", { features: ["designs", "levels", "export", "along", "reminders", "details"] });
    const pro = (await offer.catalogue()).features.find((f) => f.key === "reviews")!;
    const impact = await offer.planImpact("pro", form);
    expect(impact.lose).toEqual([{ key: "reviews", n: expect.any(Number) }]);
    expect(impact.lose[0]!.n).toBeGreaterThan(0);
    expect(impact.lose[0]!.n).toBeLessThanOrEqual(pro.on);
    expect((await access(s)).reviews).toBe("plan"); // trying it out changes nothing
    await offer.savePlan(boss, "pro", form);
    expect((await access(s)).reviews).toBe("locked");
    const [log] = (await admin.adminLogPage({ group: "plans" })).rows;
    expect(log).toMatchObject({ action: "plan.changed", detail: { plan: "Pro", from: { features: expect.arrayContaining(["reviews"]) } } });
  });
  it("turns a feature off everywhere, even for shops that paid", async () => {
    const s = await onPlan(await makeShop("cafe"), "pro"), form = { price: "99", sellable: "on" };
    expect((await offer.featureImpact("reviews", form)).lose[0]).toMatchObject({ key: "reviews" });
    await offer.saveFeature(boss, "reviews", form);
    expect((await access(s)).reviews).toBe("off");
    await expect(offer.saveFeature(boss, "reviews", { enabled: "on", sellable: "on", price: "0" })).rejects.toMatchObject({ code: "input" });
    await offer.saveFeature(boss, "reviews", { enabled: "on", sellable: "on", price: "99", nameEn: "Ratings" });
    expect((await lockedOffer(s.shop.id, "reviews"))).toMatchObject({ copy: { en: { name: "Ratings" } }, plan: { name: "Pro", centavos: 79_900 }, addon: 9900 });
  });
  it("warns when a lower Free limit could pause stamps", async () => {
    const s = await onPlan(await makeShop("cafe"), "free");
    for (let i = 0; i < 3; i++) await makeMember(s.shop.id);
    expect(await offer.planImpact("free", await planForm("free", { maxMembers: "2", maxStaff: "1" }))).toMatchObject({ overCustomers: 1, stampsMayPause: true, overStaff: expect.any(Number) });
    expect(await offer.planImpact("free", await planForm("free"))).toEqual({ lose: [], gain: [], overCustomers: 0, overStaff: 0, stampsMayPause: false });
  });
  it("creates, sells and retires a plan, and protects Free and Pro", async () => {
    const id = await offer.savePlan(boss, null, { name: "Growth", price: "599", maxMembers: "", maxStaff: "10", features: ["designs", "reviews"] });
    const s = await makeShop("cafe");
    await approvePayment(boss.userId, (await buy(s, { planId: id })).id, NOW);
    await offer.setPlanActive(boss, id, false);
    expect((await access(s, inDays(1))).reviews).toBe("plan"); // kept until it ends
    await expect(buy(s, { planId: id })).rejects.toMatchObject({ message: "Choose a plan." });
    await expect(offer.savePlan(boss, null, { name: "Growth", price: "1" })).rejects.toMatchObject({ code: "input" });
    await expect(offer.setPlanActive(boss, "pro", false)).rejects.toMatchObject({ code: "input" });
    await expect(offer.savePlan(boss, "pro", await planForm("pro", { name: "Premium" }))).rejects.toMatchObject({ code: "input" });
    await expect(offer.savePlan(boss, "starter", await planForm("starter", { price: "0" }))).rejects.toMatchObject({ code: "input" });
    await expect(offer.savePlan(boss, "starter", await planForm("starter", { maxStaff: "2.5" }))).rejects.toMatchObject({ name: "ZodError" });
  });
  it("overrides one shop until the last day, then follows the plan again", async () => {
    const [s, other] = [await onPlan(await makeShop("cafe"), "free"), await onPlan(await makeShop("cafe"), "free")];
    await expect(offer.setOverride(boss, s.shop.id, "reviews", { mode: "on", reason: "" })).rejects.toMatchObject({ name: "ZodError" });
    await expect(offer.setOverride(boss, s.shop.id, "reviews", { mode: "on", endsOn: "2027-02-01", reason: "Test shop" }, NOW)).rejects.toMatchObject({ code: "input" });
    await offer.setOverride(boss, s.shop.id, "reviews", { mode: "on", endsOn: "2027-03-05", reason: "Test shop" }, NOW);
    expect([(await access(s, inDays(4))).reviews, (await access(s, inDays(5))).reviews, (await access(other, NOW)).reviews]).toEqual(["allowed", "locked", "locked"]);
    await onPlan(s, "pro");
    await offer.setOverride(boss, s.shop.id, "reviews", { mode: "off", reason: "Misuse" }, NOW);
    expect((await access(s, NOW)).reviews).toBe("blocked");
    await offer.setOverride(boss, s.shop.id, "reviews", { mode: "plan", reason: "Sorted out" }, NOW);
    expect((await access(s, NOW)).reviews).toBe("plan");
    expect((await admin.adminLogPage({ group: "features" })).rows[0]).toMatchObject({ action: "feature.override_removed", tenantId: s.shop.id });
  });
  it("counts interest once per shop, only for locked features", async () => {
    const s = await onPlan(await makeShop("cafe"), "free");
    await saveInterest(owner(s), "export");
    await saveInterest(owner(s), "export");
    expect((await offer.catalogue()).features.find((f) => f.key === "export")!.interested).toBe(1);
    expect((await lockedOffer(s.shop.id, "export")).asked).toBe(true);
    await expect(saveInterest(owner(await makeShop("cafe")), "export")).rejects.toMatchObject({ code: "input" });
  });
});
