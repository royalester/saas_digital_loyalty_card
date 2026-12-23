import { and, eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { withTenant, withWallet } from "@/db/with-tenant";
import { GET as retentionCron } from "@/app/api/cron/retention/route";
import { anonymiseInactive, createWallet, joinShop, removeCustomer, removeMyCard, REMOVED_NAME, setCustomerOffers, setMyOffers } from "@/modules/customers/service";
import { earn } from "@/modules/loyalty/service";
import { getCard } from "@/modules/loyalty/queries";
import { customers, findCustomers, overview } from "@/modules/reports/queries";
import { freshDb, key, ledgerMatchesBalance, makeMember, makeShop, type TestDb } from "./helpers";

let db: TestDb;
beforeAll(async () => { db = await freshDb(); });
const YEAR = 365 * 86_400_000;
const ownerOf = (tenantId: string) => ({ tenantId, userId: crypto.randomUUID() });
const actions = async (tenantId: string) => (await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.tenantId, tenantId))).map((l) => l.action);
const canText = async (tenantId: string, membershipId: string) => (await customers(tenantId, {})).rows.find((r) => r.id === membershipId)?.canText;

describe("removing a customer", () => {
  it("erases the name and number, keeps the visits, hides the card everywhere and frees the number", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id, "0917 555 0301"), other = await makeMember(s.shop.id, "0917 555 0302");
    for (let i = 3; i > 0; i--) await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() }, new Date(Date.now() - i * 86_400_000));
    await removeCustomer(ownerOf(s.shop.id), m.membershipId, "The customer asked");

    const [row] = await db.select().from(schema.memberships).where(eq(schema.memberships.id, m.membershipId));
    expect(row).toMatchObject({ name: REMOVED_NAME, phone: `removed:${m.membershipId}`, walletId: null });
    expect(row!.removedAt).toBeInstanceOf(Date);
    expect(await ledgerMatchesBalance(db, m.membershipId)).toEqual({ sum: 3, balance: 3, rows: 3 });
    const consents = await db.select().from(schema.consents).where(eq(schema.consents.membershipId, m.membershipId));
    expect(consents.every((c) => c.withdrawnAt)).toBe(true);

    expect((await customers(s.shop.id, {})).rows.map((r) => r.id)).toEqual([other.membershipId]);
    expect(await withTenant(s.shop.id, (tx) => findCustomers(tx, s.shop.id, "0301", true))).toEqual([]);
    expect((await overview(s.shop.id)).members).toBe(1);
    expect(await withWallet(m.walletId, (tx) => getCard(tx, m.membershipId))).toBeNull();
    await expect(earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() })).rejects.toMatchObject({ code: "card_missing" });
    await expect(removeCustomer(ownerOf(s.shop.id), m.membershipId, "Again")).rejects.toMatchObject({ code: "card_missing" });

    // The same person can join again later, as a new card.
    const again = await joinShop(s.shop.id, m.walletId, { name: "Ana", phone: "09175550301", privacy: true });
    expect(again.status).toBe("joined");
    expect(await actions(s.shop.id)).toContain("customer.removed");
  });

  it("frees a place on the plan", async () => {
    const s = await makeShop("cafe");
    await db.insert(schema.memberships).values(Array.from({ length: 49 }, (_, i) => ({ tenantId: s.shop.id, name: "n", phone: `r${i}` })));
    const last = await makeMember(s.shop.id);
    await db.update(schema.subscriptions).set({ endsAt: new Date(Date.now() - 1000) }).where(eq(schema.subscriptions.tenantId, s.shop.id)); // Free: 50 cards
    await expect(makeMember(s.shop.id)).rejects.toMatchObject({ code: "plan_members" });
    await removeCustomer(ownerOf(s.shop.id), last.membershipId, "Duplicate card");
    await expect(makeMember(s.shop.id)).resolves.toBeTruthy();
  });

  it("needs a reason from the owner", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id);
    await expect(removeCustomer(ownerOf(s.shop.id), m.membershipId, " ")).rejects.toThrow();
  });
});

describe("the customer's own choices", () => {
  it("turns offer texts on and off, from the phone or by the owner, and logs each change", async () => {
    const s = await makeShop("salon"), m = await makeMember(s.shop.id);
    expect(await canText(s.shop.id, m.membershipId)).toBe(false);
    await setMyOffers(m.walletId, m.membershipId, true);
    expect(await canText(s.shop.id, m.membershipId)).toBe(true);
    await setMyOffers(m.walletId, m.membershipId, true); // no second consent row
    await setCustomerOffers(ownerOf(s.shop.id), m.membershipId, false);
    expect(await canText(s.shop.id, m.membershipId)).toBe(false);
    const marketing = await db.select().from(schema.consents).where(and(eq(schema.consents.membershipId, m.membershipId), eq(schema.consents.kind, "marketing")));
    expect(marketing).toHaveLength(1);
    expect(marketing[0]!.withdrawnAt).toBeInstanceOf(Date);
    expect((await actions(s.shop.id)).filter((a) => a.startsWith("customer.offers"))).toEqual(["customer.offers_on", "customer.offers_off"]);
  });

  it("only the phone holding a card can change or remove it", async () => {
    const s = await makeShop("cafe"), m = await makeMember(s.shop.id), stranger = await createWallet();
    await expect(setMyOffers(stranger.walletId, m.membershipId, true)).rejects.toMatchObject({ code: "card_missing" });
    await expect(removeMyCard(stranger.walletId, m.membershipId)).rejects.toMatchObject({ code: "card_missing" });
    await removeMyCard(m.walletId, m.membershipId);
    expect(await withWallet(m.walletId, (tx) => getCard(tx, m.membershipId))).toBeNull();
    expect((await customers(s.shop.id, {})).rows).toEqual([]);
  });

  it("the phone can read only its own cards' offer choices", async () => {
    const s = await makeShop("cafe"), mine = await makeMember(s.shop.id), theirs = await makeMember(s.shop.id);
    await setMyOffers(theirs.walletId, theirs.membershipId, true);
    const seen = await withWallet(mine.walletId, (tx) => tx.select().from(schema.consents));
    expect(seen.map((c) => c.membershipId)).toEqual([mine.membershipId]);
  });
});

describe("daily clean-up", () => {
  afterEach(() => { delete process.env.CRON_SECRET; });

  it(`erases cards with no visit for 2 years, and nothing newer`, async () => {
    const now = new Date();
    const s = await makeShop("laundry");
    const gone = await makeMember(s.shop.id), never = await makeMember(s.shop.id), recent = await makeMember(s.shop.id), fresh = await makeMember(s.shop.id);
    const old = new Date(now.getTime() - 3 * YEAR);
    await db.update(schema.memberships).set({ createdAt: old }).where(eq(schema.memberships.tenantId, s.shop.id));
    await db.update(schema.memberships).set({ createdAt: now }).where(eq(schema.memberships.id, fresh.membershipId));
    await earn(s.staff, { membershipId: gone.membershipId, idempotencyKey: key(), quantityMilli: 8000 }, new Date(now.getTime() - 2.5 * YEAR));
    await earn(s.staff, { membershipId: recent.membershipId, idempotencyKey: key(), quantityMilli: 8000 }, new Date(now.getTime() - YEAR));

    const done = await anonymiseInactive(now);
    expect(done.removed).toBe(2);
    const left = await db.select({ id: schema.memberships.id, removedAt: schema.memberships.removedAt }).from(schema.memberships).where(eq(schema.memberships.tenantId, s.shop.id));
    const removed = new Set(left.filter((r) => r.removedAt).map((r) => r.id));
    expect(removed).toEqual(new Set([gone.membershipId, never.membershipId]));
    expect(await ledgerMatchesBalance(db, gone.membershipId)).toMatchObject({ rows: 1 });
    expect((await anonymiseInactive(now)).removed).toBe(0); // already done
  });

  it("drops expired phone sign-ins", async () => {
    const w = await createWallet();
    await db.update(schema.walletSessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.walletSessions.walletId, w.walletId));
    expect((await anonymiseInactive()).sessions).toBeGreaterThanOrEqual(1);
    expect(await db.select().from(schema.walletSessions).where(eq(schema.walletSessions.walletId, w.walletId))).toEqual([]);
  });

  it("the cron address needs the secret", async () => {
    const call = (auth?: string) => retentionCron(new Request("http://x/api/cron/retention", { headers: auth ? { authorization: auth } : {} }));
    expect((await call("Bearer anything")).status).toBe(401); // no secret set: always refused
    process.env.CRON_SECRET = "cron-secret-for-tests";
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    const ok = await call("Bearer cron-secret-for-tests");
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ removed: expect.any(Number) });
  });
});
