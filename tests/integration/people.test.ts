import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { withTenant, withWallet } from "@/db/with-tenant";
import { limit } from "@/lib/rate-limit";
import { readCard, readStaff, signCard, signStaff } from "@/lib/tokens";
import { createWallet, issueRecovery, joinShop, redeemRecovery, walletFromToken } from "@/modules/customers/service";
import { getCard } from "@/modules/loyalty/queries";
import { planNotice } from "@/modules/billing/service";
import { earn, redeem } from "@/modules/loyalty/service";
import { listRewards } from "@/modules/programs/queries";
import { createPairing, deviceFromToken, pairDevice, revokeDevice, verifyPin } from "@/modules/staff/service";
import { createShop } from "@/modules/tenants/service";
import { freshDb, key, makeMember, makeShop, type TestDb } from "./helpers";

let db: TestDb;
beforeAll(async () => { db = await freshDb(); });
const sub = (tenantId: string, v: Partial<typeof schema.subscriptions.$inferInsert>) => db.update(schema.subscriptions).set(v).where(eq(schema.subscriptions.tenantId, tenantId));

describe("joining", () => {
  it("typing someone's number never opens their card", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id, "0917 555 0142"), thief = await createWallet();
    expect(await joinShop(s.shop.id, thief.walletId, { name: "X", phone: "+639175550142", privacy: true })).toEqual({ status: "needs_recovery" });
    expect(await withWallet(thief.walletId, (tx) => getCard(tx, m.membershipId))).toBeNull();
  });
  it("needs the privacy notice accepted", async () => {
    const s = await makeShop("cafe"), w = await createWallet();
    await expect(joinShop(s.shop.id, w.walletId, { name: "X", phone: "09175550143", privacy: false as never })).rejects.toThrow();
  });
  it("Free plan stops new cards at 50, existing cards still work", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id);
    await db.insert(schema.memberships).values(Array.from({ length: 49 }, (_, i) => ({ tenantId: s.shop.id, name: "n", phone: `p${i}` })));
    await makeMember(s.shop.id); // still on the Pro trial
    await sub(s.shop.id, { endsAt: new Date(Date.now() - 1000) });
    await expect(makeMember(s.shop.id)).rejects.toMatchObject({ code: "plan_members" });
    expect((await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() })).balance).toBe(1);
    await sub(s.shop.id, { isTrial: false }); // paid plan: 7 days of grace
    await makeMember(s.shop.id);
    await sub(s.shop.id, { endsAt: new Date(Date.now() - 8 * 86_400_000) });
    await expect(makeMember(s.shop.id)).rejects.toMatchObject({ code: "plan_members" });
  });
  it("over the Free limit, stamps pause 30 days after the plan ends; rewards and data stay", async () => {
    const DAY = 86_400_000, now = Date.now();
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id);
    for (let i = 0; i < 10; i++) await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() }, new Date(now - (60 - i) * DAY));
    await db.insert(schema.memberships).values(Array.from({ length: 50 }, (_, i) => ({ tenantId: s.shop.id, name: "n", phone: `q${i}` })));
    const stamp = (at = now) => earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() }, new Date(at));

    await sub(s.shop.id, { isTrial: false, endsAt: new Date(now - 29 * DAY) });
    expect((await stamp()).balance).toBe(11);
    const soon = await planNotice(s.shop.id);
    expect(soon).toMatchObject({ urgent: true, stamps: { paused: false, members: 51, limit: 50 } });
    expect(soon.stamps.pausesAt!.getTime()).toBe(now + DAY);

    await sub(s.shop.id, { endsAt: new Date(now - 31 * DAY) });
    await expect(stamp(now + 3_600_000)).rejects.toMatchObject({ code: "plan_stamps_paused" });
    expect((await planNotice(s.shop.id)).stamps.paused).toBe(true);
    const [reward] = await withTenant(s.shop.id, (tx) => listRewards(tx, s.shop.id));
    expect((await redeem(s.staff, { membershipId: m.membershipId, rewardId: reward!.id, idempotencyKey: key() })).balance).toBe(1);

    await sub(s.shop.id, { endsAt: new Date(now + 30 * DAY) }); // paid again
    expect((await stamp(now + 7_200_000)).balance).toBe(2);
  });
  it("shops within the Free limit keep stamping after their plan ends", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id);
    await sub(s.shop.id, { endsAt: new Date(Date.now() - 365 * 86_400_000) });
    expect((await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() })).balance).toBe(1);
    expect((await planNotice(s.shop.id)).stamps.pausesAt).toBeNull();
  });
  it("two shops with the same name both work", async () => {
    const mk = () => createShop({ name: "Kape Ñiño!", shopType: "cafe", ownerUserId: crypto.randomUUID() });
    const [x, y] = [await mk(), await mk()];
    expect(x.shop.slug).toBe("kape-nino");
    expect(y.shop.slug).toMatch(/^kape-nino-.{4}$/);
  });
});

describe("recovery", () => {
  it("moves the card once and only in that shop", async () => {
    const s = await makeShop("cafe"), other = await makeShop("cafe"), m = await makeMember(s.shop.id), phone2 = await createWallet();
    await expect(issueRecovery(other.staff, m.membershipId)).rejects.toMatchObject({ code: "card_missing" });
    const token = await issueRecovery(s.staff, m.membershipId);
    await expect(redeemRecovery(other.shop.id, phone2.walletId, token)).rejects.toMatchObject({ code: "recovery_invalid" });
    expect(await redeemRecovery(s.shop.id, phone2.walletId, token)).toBe(m.membershipId);
    await expect(redeemRecovery(s.shop.id, m.walletId, token)).rejects.toMatchObject({ code: "recovery_invalid" });
    expect(await withWallet(m.walletId, (tx) => getCard(tx, m.membershipId))).toBeNull();
    expect(await withWallet(phone2.walletId, (tx) => getCard(tx, m.membershipId))).not.toBeNull();
  });
});

describe("staff access", () => {
  it("locks after 5 wrong PINs, even for the right PIN", async () => {
    const s = await makeShop("cafe");
    expect((await verifyPin(s.shop.id, s.staffId, "1111")).role).toBe("staff");
    for (let i = 0; i < 4; i++) await expect(verifyPin(s.shop.id, s.staffId, "0000")).rejects.toMatchObject({ code: "pin_wrong" });
    await expect(verifyPin(s.shop.id, s.staffId, "0000")).rejects.toMatchObject({ code: "pin_locked" });
    await expect(verifyPin(s.shop.id, s.staffId, "1111")).rejects.toMatchObject({ code: "pin_locked" });
  });
  it("pairing works once and a revoked device stops at once", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id);
    const c = await createPairing(s.shop.id, s.branch.id, "Phone 2"), d = await pairDevice(c);
    await expect(pairDevice(c)).rejects.toMatchObject({ code: "pairing_invalid" });
    expect((await deviceFromToken(d.token))?.id).toBe(d.deviceId);
    await revokeDevice(s.shop.id, d.deviceId);
    expect(await deviceFromToken(d.token)).toBeNull();
    await expect(earn({ ...s.staff, deviceId: d.deviceId }, { membershipId: m.membershipId, idempotencyKey: key() })).rejects.toMatchObject({ code: "staff_signed_out" });
  });
});

describe("tokens and limits", () => {
  it("rejects expired, altered, other-shop and wrong-purpose codes", async () => {
    const [a, b, card] = [key(), key(), key()];
    const t = signCard(a, card);
    expect(t).toHaveLength(48);
    expect(readCard(t, a)).toBe(card);
    const code = (f: () => unknown) => { try { f(); return "accepted"; } catch (e) { return (e as { code: string }).code; } };
    expect(code(() => readCard(t, b))).toBe("card_other_shop");
    expect(code(() => readCard(signCard(a, card, -1), a))).toBe("card_expired");
    // Changing any single character is caught.
    for (let i = 0; i < 48; i++) expect(code(() => readCard(t.slice(0, i) + (t[i] === "A" ? "B" : "A") + t.slice(i + 1), a))).not.toBe("accepted");
    const staffToken = await signStaff({ tenantId: a, staffId: "s", deviceId: "d" });
    expect(code(() => readCard(staffToken, a))).toBe("card_unknown");
    expect(await readStaff(t)).toBeNull();
  });
  it("finds a wallet only with its real token", async () => {
    const w = await createWallet();
    expect(await walletFromToken(w.token)).toBe(w.walletId);
    expect(await walletFromToken("nope")).toBeNull();
  });
  it("limits repeated tries", async () => {
    for (let i = 0; i < 3; i++) await limit("join", "1.2.3.4", 3, 60);
    await expect(limit("join", "1.2.3.4", 3, 60)).rejects.toMatchObject({ code: "rate_limited" });
    await limit("join", "5.6.7.8", 3, 60);
  });
});
