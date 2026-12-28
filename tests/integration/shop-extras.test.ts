import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { withTenant, withWallet } from "@/db/with-tenant";
import { catalogue, saveFeature, setOverride } from "@/modules/features/admin";
import { setCustomerOffers } from "@/modules/customers/service";
import { getCard } from "@/modules/loyalty/queries";
import { earn, redeem, reverse } from "@/modules/loyalty/service";
import { addReward, markReminded, parseProgramForm, saveReminder, updateProgram, updateReward } from "@/modules/owners/service";
import { customers, dueReminders } from "@/modules/reports/queries";
import { cardExtras, ownInfo, parseInfo, publicInfo, saveInfo } from "@/modules/tenants/info";
import { toCardView } from "@/themes/view";
import { freshDb, key, ledgerMatchesBalance, makeMember, makeShop, type TestDb } from "./helpers";

let db: TestDb;
const DAY = 86_400_000, ago = (n: number) => new Date(Date.now() - n * DAY);
const boss = { userId: "00000000-0000-4000-8000-0000000000ad", email: "admin@test" };
type Shop = Awaited<ReturnType<typeof makeShop>>;
type Member = Awaited<ReturnType<typeof makeMember>>;
const owner = (s: Shop) => ({ tenantId: s.shop.id, userId: crypto.randomUUID() });
beforeAll(async () => { db = await freshDb(); });

/** The laundry from the owner's example: 5th visit a free wash and dry, 10th a free conditioner. */
async function laundry(form: Record<string, string> = {}) {
  const s = await makeShop("laundry"), o = owner(s);
  await updateProgram(o, parseProgramForm({ type: "visit_stamp", stampsPerVisit: "1", along: "on", ...form }));
  const [old] = await db.select().from(schema.rewards).where(eq(schema.rewards.tenantId, s.shop.id));
  await updateReward(o, old!.id, { name: "Free wash and dry", details: "", cost: "5" });
  await addReward(o, { name: "Free conditioner", cost: "10" });
  const ids = Object.fromEntries((await db.select().from(schema.rewards).where(eq(schema.rewards.tenantId, s.shop.id))).map((r) => [r.cost, r.id]));
  const m = await makeMember(s.shop.id);
  const visit = async (n: number, day = 0) => { let last; for (let i = 0; i < n; i++) last = await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() }, day ? ago(day) : undefined); return last!; };
  const claim = (cost: number) => redeem(s.staff, { membershipId: m.membershipId, rewardId: ids[cost]!, idempotencyKey: key() });
  const undo = (entryId: string) => reverse(s.manager, { membershipId: m.membershipId, entryId, reason: "Mistake", idempotencyKey: key() });
  const view = async () => { const v = toCardView((await withWallet(m.walletId, (tx) => getCard(tx, m.membershipId)))!); return { balance: v.balance, states: v.rewards.map((r) => r.state), size: v.size, goal: v.goal?.cost }; };
  return { s, o, m, ids, visit, claim, undo, view };
}

describe("rewards along the way", () => {
  it("gives the 5th and the 10th on one card, then starts again", async () => {
    const { m, visit, claim, view } = await laundry();
    await visit(5);
    expect(await view()).toEqual({ balance: 5, states: ["ready", "waiting"], size: 10, goal: 10 });
    expect((await claim(5)).balance).toBe(5); // stamps stay
    await expect(claim(5)).rejects.toMatchObject({ code: "already_claimed" });
    await visit(5);
    expect(await view()).toMatchObject({ balance: 10, states: ["claimed", "ready"] });
    expect((await claim(10)).balance).toBe(0);
    await visit(5);
    expect(await view()).toMatchObject({ balance: 5, states: ["ready", "waiting"] });
    await claim(5);
    const l = await ledgerMatchesBalance(db, m.membershipId);
    expect(l.sum).toBe(l.balance);
  });
  it("won't let the last reward swallow an earlier one, and carries extra stamps over", async () => {
    const { visit, claim, view } = await laundry();
    await visit(12);
    await expect(claim(10)).rejects.toMatchObject({ code: "earlier_first", message: "Give Free wash and dry first. This reward starts the card again." });
    await claim(5);
    expect((await claim(10)).balance).toBe(2);
    expect((await view()).states).toEqual(["waiting", "waiting"]);
  });
  it("two taps at once give it once", async () => {
    const { visit, claim } = await laundry();
    await visit(5);
    expect((await Promise.allSettled([claim(5), claim(5)])).map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });
  it("undo puts everything back, in the right order", async () => {
    const { visit, claim, undo, view } = await laundry();
    const fifth = await visit(5), wash = await claim(5);
    await expect(undo(fifth.entry.id)).rejects.toMatchObject({ code: "already_spent" });
    await undo(wash.entry.id);
    expect(await view()).toMatchObject({ balance: 5, states: ["ready", "waiting"] });
    await claim(5);
    await visit(5);
    const last = await claim(10);
    await undo(last.entry.id);
    expect(await view()).toMatchObject({ balance: 10, states: ["claimed", "ready"] }); // the first isn't offered twice
    const again = await claim(10);
    await visit(5);
    await claim(5);
    await expect(undo(again.entry.id)).rejects.toMatchObject({ code: "newer_first" });
  });
  it("starts fresh when every stamp has expired", async () => {
    const { visit, claim, view, s, m, ids } = await laundry({ expiryDays: "10" });
    await visit(5, 20);
    await redeem(s.staff, { membershipId: m.membershipId, rewardId: ids[5]!, idempotencyKey: key() }, ago(19));
    await visit(5);
    expect(await view()).toMatchObject({ balance: 5, states: ["ready", "waiting"] });
    await claim(5);
  });
  it("editing a reward keeps it claimed, and the owner's Ready list agrees with the card", async () => {
    const { s, o, m, ids, visit, claim, view } = await laundry();
    const ready = async () => (await customers(s.shop.id, { ready: true })).rows.map((r) => r.id);
    await visit(5);
    expect(await ready()).toEqual([m.membershipId]);
    await claim(5);
    expect(await ready()).toEqual([]);
    await updateReward(o, ids[5]!, { name: "Free dry", cost: "4" });
    expect((await view()).states).toEqual(["claimed", "waiting"]);
    await visit(5);
    expect(await ready()).toEqual([m.membershipId]);
    const other = await makeShop("cafe");
    await expect(updateReward(owner(other), ids[5]!, { name: "Hacked", cost: "1" })).rejects.toMatchObject({ code: "reward_missing" });
  });
  it("goes back to using stamps when the admin turns it off, and remembers the owner's choice", async () => {
    const { s, o, visit, claim, view } = await laundry();
    await setOverride(boss, s.shop.id, "along", { mode: "off", reason: "Testing" });
    await visit(5);
    expect(await view()).toMatchObject({ size: 10, states: ["ready", "waiting"] });
    await updateProgram(o, parseProgramForm({ type: "visit_stamp", stampsPerVisit: "1" })); // the form hides the choice
    expect((await claim(5)).balance).toBe(0);
    await setOverride(boss, s.shop.id, "along", { mode: "plan", reason: "Testing" });
    await visit(5);
    expect((await claim(5)).balance).toBe(5);
  });
  it("shops that didn't choose it work as before", async () => {
    const { visit, claim } = await laundry({ along: "off" });
    await visit(10);
    expect([(await claim(5)).balance, (await claim(5)).balance]).toEqual([5, 0]);
  });
});

describe("reminders", () => {
  const due = (s: Shop) => withTenant(s.shop.id, (tx) => dueReminders(tx, s.shop.id));
  const away = async (s: Shop, days: number, offers = true): Promise<Member> => {
    const m = await makeMember(s.shop.id);
    await earn(s.staff, { membershipId: m.membershipId, idempotencyKey: key() }, ago(days));
    if (offers) await setCustomerOffers(owner(s), m.membershipId, true);
    return m;
  };
  it("lists who has been away 2 weeks, once, until they visit again", async () => {
    const s = await makeShop("cafe"), o = owner(s);
    const [long, quiet] = [await away(s, 30), await away(s, 15)];
    await away(s, 13); await away(s, 20, false); await makeMember(s.shop.id);
    expect(await due(s)).toMatchObject({ total: 2, noOffers: 1, rows: [{ id: long.membershipId }, { id: quiet.membershipId }] });
    await markReminded(o, long.membershipId);
    expect((await due(s)).rows.map((r) => r.id)).toEqual([quiet.membershipId]);
    await saveReminder(o, { on: "on", days: "7", text: "" });
    expect((await due(s)).total).toBe(2);
    await saveReminder(o, { days: "7" });
    expect((await due(s)).total).toBe(0);
    await markReminded(owner(await makeShop("cafe")), quiet.membershipId); // another shop can't touch it
    await saveReminder(o, { on: "on", days: "14" });
    expect((await due(s)).total).toBe(1);
    for (const days of ["2", "400", "x"]) await expect(async () => saveReminder(o, { on: "on", days })).rejects.toMatchObject({ name: "ZodError" });
  });
  it("shows the customer a note, and stops everywhere when the admin turns it off", async () => {
    const s = await makeShop("cafe"), m = await away(s, 16);
    const note = async () => (await withWallet(m.walletId, (tx) => cardExtras(tx, m.membershipId)))!.away;
    expect(await note()).toBe(16);
    await setOverride(boss, s.shop.id, "reminders", { mode: "off", reason: "Testing" });
    expect([await note(), (await due(s)).total]).toEqual([null, 0]);
    await expect(saveReminder(owner(s), { on: "on", days: "14" })).rejects.toMatchObject({ code: "feature_locked" });
    await expect(markReminded(owner(s), m.membershipId)).rejects.toMatchObject({ code: "feature_locked" });
  });
});

describe("shop details", () => {
  const form = (o: Record<string, string>, services: [string, string, string][] = []) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); for (const [n, p, t] of services) { f.append("serviceName", n); f.append("servicePrice", p); f.append("serviceNote", t); } return f; };
  it("saves prices, hours and contacts, and shows them to customers", async () => {
    const s = await makeShop("laundry"), m = await makeMember(s.shop.id);
    expect(await publicInfo(s.shop.id)).toBeNull();
    const info = parseInfo(form({ "open-mon": "on", "from-mon": "08:00", "to-mon": "20:00", "from-tue": "09:00", phone: "(02) 8123 4567", link: "facebook.com/labada", map: "http://maps.app.goo.gl/x" }, [["Wash and dry", "₱180 per 8 kg", ""], ["", "", ""]]));
    expect(info).toEqual({ services: [{ name: "Wash and dry", price: "₱180 per 8 kg", note: "" }], hours: { mon: ["08:00", "20:00"] }, phone: "(02) 8123 4567", link: "https://facebook.com/labada", map: "https://maps.app.goo.gl/x" });
    await saveInfo(owner(s), info);
    expect(await publicInfo(s.shop.id)).toEqual(info);
    expect((await withWallet(m.walletId, (tx) => cardExtras(tx, m.membershipId)))!.info).toEqual(info);
    await setOverride(boss, s.shop.id, "details", { mode: "off", reason: "Testing" });
    expect(await publicInfo(s.shop.id)).toBeNull();
    expect((await withWallet(m.walletId, (tx) => cardExtras(tx, m.membershipId)))!.info).toBeNull();
    await expect(saveInfo(owner(s), {})).rejects.toMatchObject({ code: "feature_locked" });
    expect(await ownInfo(s.shop.id)).toEqual(info); // kept
  });
  it("refuses unsafe links and half-filled rows", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "https://user:pw@evil.com", "nope"]) expect(() => parseInfo(form({ link: bad })), bad).toThrow();
    for (const o of [{ phone: "call me" }, { email: "x" }, { "open-mon": "on", "from-mon": "8am", "to-mon": "20:00" }] as Record<string, string>[]) expect(() => parseInfo(form(o))).toThrow();
    expect(() => parseInfo(form({}, [["", "₱50", ""]]))).toThrow("Enter a name for each service");
  });
  it("gives the admin a working switch and counts for all three", async () => {
    const f = Object.fromEntries((await catalogue()).features.map((x) => [x.key, x]));
    for (const k of ["along", "reminders", "details"] as const) expect(f[k]).toMatchObject({ enabled: true, sellable: false, using: expect.any(Number) });
    expect([f.along!.using > 0, f.reminders!.using > 0]).toEqual([true, true]);
    await saveFeature(boss, "details", { price: "" });
    const s = await makeShop("cafe");
    await expect(saveInfo(owner(s), { phone: "1234567" })).rejects.toMatchObject({ code: "feature_locked" });
    await saveFeature(boss, "details", { enabled: "on", price: "" });
    await saveInfo(owner(s), { phone: "1234567" });
  });
});
