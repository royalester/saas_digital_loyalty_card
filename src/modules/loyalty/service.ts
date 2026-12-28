import { and, desc, eq, gte, inArray, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Tx } from "@/db/client";
import { balances, ledgerEntries, memberships, rewards } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { assertCanStamp, hasFeature } from "@/modules/billing/entitlements";
import { claimedNow, computeEarn, pickTier, rewardStates, unitsToExpire, type EarnEvent } from "@/modules/programs/engine";
import { getActiveProgram, listRewards, listTiers } from "@/modules/programs/queries";
import { unitName } from "@/modules/programs/schema";
import { requireManager, requireStaff, type Actor } from "@/modules/staff/service";

type Entry = typeof ledgerEntries.$inferSelect;
type Base = { membershipId: string; idempotencyKey: string };
export type ActionResult = { entry: Entry; balance: number; repeated: boolean };
const undo = alias(ledgerEntries, "undo");

/** Locks the card so two actions on it can never overlap. */
async function lockBalance(tx: Tx, tenantId: string, membershipId: string) {
  const [b] = await tx.select().from(balances).where(and(eq(balances.tenantId, tenantId), eq(balances.membershipId, membershipId))).for("update");
  // A removed customer's card takes no more stamps or rewards.
  const [m] = b ? await tx.select({ removedAt: memberships.removedAt }).from(memberships).where(and(eq(memberships.tenantId, tenantId), eq(memberships.id, membershipId))) : [];
  if (!b || !m || m.removedAt) throw new AppError("card_missing", "Card not found.");
  return b;
}
/** A retry of a finished action returns the first result instead of acting again. */
async function findRepeat(tx: Tx, tenantId: string, kind: Entry["kind"], input: Base) {
  const [e] = await tx.select().from(ledgerEntries).where(and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.idempotencyKey, input.idempotencyKey)));
  if (e && (e.kind !== kind || e.membershipId !== input.membershipId)) throw new AppError("key_reused", "Please start this action again.");
  return e;
}
async function post(tx: Tx, before: number, values: typeof ledgerEntries.$inferInsert): Promise<ActionResult> {
  const [entry] = await tx.insert(ledgerEntries).values(values).returning();
  const balance = before + values.units;
  await tx.update(balances).set({ units: balance }).where(eq(balances.membershipId, values.membershipId));
  return { entry: entry!, balance, repeated: false };
}
/** Works out this round's rewards from the history, so an undo or an expiry can never leave them wrong. */
async function refreshClaims(tx: Tx, tenantId: string, membershipId: string) {
  const entries = await tx.select().from(ledgerEntries).where(and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.membershipId, membershipId)));
  const claimed = claimedNow(entries);
  await tx.update(balances).set({ claimed }).where(eq(balances.membershipId, membershipId));
  return claimed;
}
async function expireDue(tx: Tx, tenantId: string, membershipId: string, balance: number, now: Date) {
  const entries = await tx.select({ id: ledgerEntries.id, kind: ledgerEntries.kind, units: ledgerEntries.units, reversesId: ledgerEntries.reversesId, expiresAt: ledgerEntries.expiresAt })
    .from(ledgerEntries).where(and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.membershipId, membershipId)));
  const due = Math.min(balance, unitsToExpire(entries, now));
  if (!due) return balance;
  const left = (await post(tx, balance, { tenantId, membershipId, kind: "expire", units: -due, createdAt: now, idempotencyKey: `expire:${crypto.randomUUID()}` })).balance;
  await refreshClaims(tx, tenantId, membershipId);
  return left;
}

/** Current tier from visits in each tier's rolling window. Reversed visits do not count. */
export async function currentTier(tx: Tx, tenantId: string, membershipId: string, now = new Date()) {
  const all = await listTiers(tx, tenantId);
  // Levels are kept while the shop's plan leaves them out, but they give no bonus.
  if (!all.length || !(await hasFeature(tx, tenantId, "levels", now))) return null;
  const since = (months: number) => {
    const d = new Date(now);
    d.setUTCMonth(d.getUTCMonth() - months);
    return d;
  };
  const longest = since(Math.max(...all.map((t) => t.windowMonths)));
  const visits = await tx.select({ at: ledgerEntries.createdAt }).from(ledgerEntries)
    .leftJoin(undo, eq(undo.reversesId, ledgerEntries.id))
    .where(and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.membershipId, membershipId), eq(ledgerEntries.kind, "earn"), gte(ledgerEntries.createdAt, longest), isNull(undo.id)));
  return pickTier(all, (m) => visits.filter((v) => v.at >= since(m)).length);
}

/** approvedById: a manager whose PIN was just checked. Needed above the shop's limits. */
export function earn(actor: Actor, input: Base & EarnEvent & { approvedById?: string }, now = new Date()): Promise<ActionResult> {
  const { tenantId } = actor;
  return withTenant(tenantId, async (tx) => {
    const who = await requireStaff(tx, actor);
    const b = await lockBalance(tx, tenantId, input.membershipId);
    const repeat = await findRepeat(tx, tenantId, "earn", input);
    if (repeat) return { entry: repeat, balance: b.units, repeated: true };
    await assertCanStamp(tx, tenantId, now);

    const { config, versionId } = await getActiveProgram(tx, tenantId);
    const tier = await currentTier(tx, tenantId, input.membershipId, now);
    const { units, overLimit } = computeEarn(config, input, tier?.multiplierPercent);
    if (units < 1) throw new AppError("earn_none", `That is not enough to earn a ${unitName(config.type, 1)}.`);
    const tooSoon = b.lastEarnedAt && now.getTime() - b.lastEarnedAt.getTime() < config.minMinutesBetween * 60_000;
    if (input.approvedById) await requireManager(tx, tenantId, input.approvedById);
    else if (tooSoon) throw new AppError("needs_approval", "This card was used a short while ago. A manager can approve it.");
    else if (overLimit) throw new AppError("needs_approval", "This is above your shop's limit. A manager can approve it.");

    const before = await expireDue(tx, tenantId, input.membershipId, b.units, now);
    const done = await post(tx, before, {
      tenantId, membershipId: input.membershipId, kind: "earn", units,
      quantityMilli: config.type === "quantity_stamp" ? input.quantityMilli : null,
      amountCentavos: config.type === "spend_points" ? input.amountCentavos : null,
      programVersionId: versionId, staffId: actor.staffId, approvedById: input.approvedById, deviceId: actor.deviceId, branchId: who.branchId,
      idempotencyKey: input.idempotencyKey, createdAt: now,
      expiresAt: config.expiryDays ? new Date(now.getTime() + config.expiryDays * 86_400_000) : null,
    });
    await tx.update(balances).set({ lastEarnedAt: now }).where(eq(balances.membershipId, input.membershipId));
    return done;
  });
}

/** Whether this shop gives rewards along the way: its own setting, and only while the feature is on for it. */
export async function rewardsAlong(tx: Tx, tenantId: string, now = new Date()) {
  return (await getActiveProgram(tx, tenantId)).config.along && (await hasFeature(tx, tenantId, "along", now));
}

export function redeem(actor: Actor, input: Base & { rewardId: string }, now = new Date()): Promise<ActionResult> {
  const { tenantId } = actor;
  return withTenant(tenantId, async (tx) => {
    const who = await requireStaff(tx, actor);
    const b = await lockBalance(tx, tenantId, input.membershipId);
    const repeat = await findRepeat(tx, tenantId, "redeem", input);
    if (repeat) return { entry: repeat, balance: b.units, repeated: true };
    const [reward] = await tx.select().from(rewards).where(and(eq(rewards.tenantId, tenantId), eq(rewards.id, input.rewardId), eq(rewards.active, true)));
    if (!reward) throw new AppError("reward_missing", "This reward is no longer available.");
    const before = await expireDue(tx, tenantId, input.membershipId, b.units, now);
    if (before < reward.cost) throw new AppError("not_enough", `This reward needs ${reward.cost}. The card has ${before}.`);
    const along = await rewardsAlong(tx, tenantId, now);
    const all = rewardStates(await listRewards(tx, tenantId), before, along, await refreshClaims(tx, tenantId, input.membershipId));
    const mine = all.find((r) => r.id === reward.id)!;
    if (mine.state === "claimed") throw new AppError("already_claimed", "This reward was already given on this card. It comes back when the card starts again.");
    // The last reward starts the card again, so an earlier one still waiting would be lost.
    const waiting = along && mine.spends ? all.find((r) => r.id !== mine.id && r.state === "ready") : undefined;
    if (waiting) throw new AppError("earlier_first", `Give ${waiting.name} first. This reward starts the card again.`);
    const done = await post(tx, before, {
      tenantId, membershipId: input.membershipId, kind: "redeem", units: mine.spends ? -mine.spends : 0, rewardId: reward.id,
      staffId: actor.staffId, deviceId: actor.deviceId, branchId: who.branchId, idempotencyKey: input.idempotencyKey, createdAt: now,
    });
    await refreshClaims(tx, tenantId, input.membershipId);
    return done;
  });
}

type Input = Base & { entryId: string; reason: string };
/** Undo an earn or a redemption. History stays; an opposite entry is added. Managers do this at the counter. */
export async function reverse(actor: Actor, input: Input, now = new Date()): Promise<ActionResult> {
  const reason = needReason(input.reason);
  return withTenant(actor.tenantId, async (tx) => {
    const who = await requireStaff(tx, actor);
    await requireManager(tx, actor.tenantId, actor.staffId);
    return undoEntry(tx, actor.tenantId, { ...input, reason }, { staffId: actor.staffId, deviceId: actor.deviceId, branchId: who.branchId }, now);
  });
}
/** The owner correcting a mistake from the dashboard. Saved in the shop's log with the reason. */
export async function reverseByOwner(owner: { userId: string; tenantId: string }, input: Input, now = new Date()): Promise<ActionResult> {
  const reason = needReason(input.reason);
  return withTenant(owner.tenantId, async (tx) => {
    const done = await undoEntry(tx, owner.tenantId, { ...input, reason }, { staffId: null, deviceId: null, branchId: null }, now);
    if (!done.repeated) await audit(tx, owner.tenantId, `owner:${owner.userId}`, "entry.reversed", { membershipId: input.membershipId, entryId: input.entryId, reason });
    return done;
  });
}
function needReason(text: string) {
  const reason = text.trim();
  if (reason.length < 3) throw new AppError("reason_needed", "Enter a reason.");
  return reason;
}
async function undoEntry(tx: Tx, tenantId: string, input: Input, by: { staffId: string | null; deviceId: string | null; branchId: string | null }, now: Date): Promise<ActionResult> {
  const b = await lockBalance(tx, tenantId, input.membershipId);
  const repeat = await findRepeat(tx, tenantId, "reverse", input);
  if (repeat) return { entry: repeat, balance: b.units, repeated: true };
  const [target] = await tx.select().from(ledgerEntries)
    .where(and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.membershipId, input.membershipId), eq(ledgerEntries.id, input.entryId)));
  if (!target || (target.kind !== "earn" && target.kind !== "redeem")) throw new AppError("cannot_reverse", "This entry can't be undone.");
  if (await tx.$count(ledgerEntries, eq(ledgerEntries.reversesId, target.id))) throw new AppError("already_reversed", "This was already undone.");
  if (target.kind === "earn" && target.expiresAt && target.expiresAt <= now) throw new AppError("cannot_reverse", "These have already expired.");
  if (b.units - target.units < 0) throw new AppError("already_spent", "The customer has already used these on a reward. Undo the reward first.");
  if (b.claimed.length && target.units) {
    // Rewards given along the way used no stamps, so taking away what earned them needs its own check.
    const given = await tx.select({ cost: rewards.cost }).from(rewards).where(and(eq(rewards.tenantId, tenantId), inArray(rewards.id, b.claimed)));
    const highest = Math.max(0, ...given.map((r) => r.cost));
    if (target.kind === "earn" && b.units >= highest && b.units - target.units < highest) throw new AppError("already_spent", "The customer has already used these on a reward. Undo the reward first.");
    // Undoing the reward that ended a round would mix that round's rewards with this one's.
    if (target.kind === "redeem") throw new AppError("newer_first", "Undo the newer reward first.");
  }
  const done = await post(tx, b.units, {
    tenantId, membershipId: input.membershipId, kind: "reverse", units: target.units ? -target.units : 0, reversesId: target.id, reason: input.reason,
    ...by, idempotencyKey: input.idempotencyKey, createdAt: now,
  });
  await refreshClaims(tx, tenantId, input.membershipId);
  if (target.kind === "earn") {
    // Undoing a mistake must not leave the "too soon" timer running.
    const [last] = await tx.select({ at: ledgerEntries.createdAt }).from(ledgerEntries).leftJoin(undo, eq(undo.reversesId, ledgerEntries.id))
      .where(and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.membershipId, input.membershipId), eq(ledgerEntries.kind, "earn"), isNull(undo.id)))
      .orderBy(desc(ledgerEntries.createdAt)).limit(1);
    await tx.update(balances).set({ lastEarnedAt: last?.at ?? null }).where(eq(balances.membershipId, input.membershipId));
  }
  return done;
}
