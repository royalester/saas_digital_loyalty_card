import { and, asc, count, desc, eq, gte, ilike, isNull, lt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { balances, consents, ledgerEntries, memberships, rewards, staff, tenants } from "@/db/schema";
import type { Tx } from "@/db/client";
import { withTenant } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { localPhone } from "@/lib/phone";
import { audit } from "@/modules/audit/service";
import { getCard } from "@/modules/loyalty/queries";
import { reminderOf } from "@/config/reminders";
import { rewardsAlong } from "@/modules/loyalty/service";
import { liveMember } from "@/modules/customers/live";
import { getActiveProgram } from "@/modules/programs/queries";
import { assertFeature, getEntitlements, hasFeature } from "@/modules/billing/entitlements";

const ago = (days: number) => new Date(Date.now() - days * 86_400_000);
/** Midnight in Manila, which is always UTC+8. */
export const manilaToday = (now = Date.now()) => new Date(Math.floor((now + 8 * 3_600_000) / 86_400_000) * 86_400_000 - 8 * 3_600_000);
const undo = alias(ledgerEntries, "undo");

/** Quiet for this long and not reminded since their last visit. */
const quietSince = (days: number) => and(liveMember(), lt(balances.lastEarnedAt, ago(days)), or(isNull(balances.remindedAt), lt(balances.remindedAt, balances.lastEarnedAt)));
const agreed = and(eq(consents.tenantId, memberships.tenantId), eq(consents.membershipId, memberships.id), eq(consents.kind, "marketing"), isNull(consents.withdrawnAt));
/** Who to remind now, longest away first. `noOffers` counts the ones who can't be texted because they didn't agree. */
export async function dueReminders(tx: Tx, tenantId: string) {
  const [shop] = await tx.select({ reminder: tenants.reminder }).from(tenants).where(eq(tenants.id, tenantId));
  const settings = reminderOf(shop!.reminder);
  if (!settings.on || !(await hasFeature(tx, tenantId, "reminders"))) return { settings, total: 0, noOffers: 0, rows: [] };
  const due = and(eq(memberships.tenantId, tenantId), quietSince(settings.days));
  const [n] = await tx.select({ total: sql<number>`(count(*) filter (where ${consents.id} is not null))::int`, noOffers: sql<number>`(count(*) filter (where ${consents.id} is null))::int` })
    .from(memberships).innerJoin(balances, eq(balances.membershipId, memberships.id)).leftJoin(consents, agreed).where(due);
  const rows = await tx.select({ id: memberships.id, name: memberships.name, phone: memberships.phone, last: balances.lastEarnedAt })
    .from(memberships).innerJoin(balances, eq(balances.membershipId, memberships.id)).innerJoin(consents, agreed).where(due)
    .orderBy(asc(balances.lastEarnedAt), asc(memberships.id)).limit(PAGE);
  return { settings, ...n!, rows };
}

export const overview = (tenantId: string) => withTenant(tenantId, async (tx) => {
  const entry = (kind: "earn" | "redeem", since: Date) => and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.kind, kind), gte(ledgerEntries.createdAt, since), isNull(undo.id));
  const total = async (kind: "earn" | "redeem", since: Date) => (await tx.select({ n: count() }).from(ledgerEntries).leftJoin(undo, eq(undo.reversesId, ledgerEntries.id)).where(entry(kind, since)))[0]!.n;
  const perMember = tx.select({ id: ledgerEntries.membershipId, n: count().as("n") }).from(ledgerEntries).leftJoin(undo, eq(undo.reversesId, ledgerEntries.id)).where(entry("earn", ago(30))).groupBy(ledgerEntries.membershipId).as("m");
  const [visitors] = await tx.select({ all: count(), repeat: sql<number>`(count(*) filter (where ${perMember.n} > 1))::int` }).from(perMember);
  const reminders = await dueReminders(tx, tenantId);
  return {
    members: await tx.$count(memberships, and(eq(memberships.tenantId, tenantId), liveMember())),
    today: await total("earn", manilaToday()),
    visits: await total("earn", ago(30)),
    redeemed: await total("redeem", ago(30)),
    visitors: visitors!.all,
    repeat: visitors!.repeat,
    lapsed: await tx.$count(balances, and(eq(balances.tenantId, tenantId), lt(balances.lastEarnedAt, ago(30)))),
    due: reminders.total, dueDays: reminders.settings.days,
    plan: await getEntitlements(tx, tenantId),
    recent: await tx.select({ id: ledgerEntries.id, kind: ledgerEntries.kind, units: ledgerEntries.units, at: ledgerEntries.createdAt, reason: ledgerEntries.reason, customer: memberships.name, staff: staff.name, reward: rewards.name })
      .from(ledgerEntries).innerJoin(memberships, eq(memberships.id, ledgerEntries.membershipId)).leftJoin(staff, eq(staff.id, ledgerEntries.staffId)).leftJoin(rewards, eq(rewards.id, ledgerEntries.rewardId))
      .where(eq(ledgerEntries.tenantId, tenantId)).orderBy(desc(ledgerEntries.createdAt)).limit(12),
  };
});

const like = (s: string) => s.replace(/[\\%_]/g, "\\$&");
/**
 * Matches a typed name or any run of digits from the number: "ana", "0101" (last 4), "0917 555" (the start).
 * `strict` asks for at least 2 letters or 4 digits, so a counter phone can't list everyone.
 */
export function customerMatch(q: string, strict = false) {
  const text = q.trim().slice(0, 60);
  let digits = text.replace(/\D/g, "");
  const letters = text.replace(/[\d\s+().-]/g, "");
  if (digits.length > 9) digits = digits.replace(/^(63|0)/, "");
  const byNumber = digits.length >= (strict ? 4 : 1) && !letters
    ? or(ilike(memberships.phone, `%${digits}%`), digits.startsWith("0") ? ilike(memberships.phone, `+63${digits.slice(1)}%`) : undefined)
    : undefined;
  const byName = letters.length >= (strict ? 2 : 1) ? ilike(memberships.name, `%${like(text)}%`) : undefined;
  return byNumber || byName ? or(byNumber, byName) : null;
}

export const PAGE = 50;
export const SORTS = ["new", "visits", "last"] as const;
export type CustomerFilter = { search?: string; inactiveDays?: number; ready?: boolean; sort?: (typeof SORTS)[number]; page?: number };
const visitCount = sql<number>`(select count(*)::int from ${ledgerEntries} e where e.tenant_id = ${memberships.tenantId} and e.membership_id = ${memberships.id} and e.kind = 'earn')`;
function customerQuery(tx: Tx, tenantId: string, f: CustomerFilter, along: boolean) {
  const q = f.search?.trim();
  const match = q ? customerMatch(q) : undefined;
  const where = and(
    eq(memberships.tenantId, tenantId),
    liveMember(),
    q ? (match ?? sql`false`) : undefined,
    f.inactiveDays ? lt(balances.lastEarnedAt, ago(f.inactiveDays)) : undefined,
    // Along the way, a reward already given this round isn't ready again. The last one always is once it's reached.
    f.ready ? sql`exists (select 1 from ${rewards} where ${rewards.tenantId} = ${tenantId} and ${rewards.active} and ${rewards.cost} <= ${balances.units}${along
      ? sql` and (not ${balances.claimed} @> to_jsonb(${rewards.id}::text) or ${rewards.cost} = (select max(x.cost) from rewards x where x.tenant_id = ${tenantId} and x.active))` : sql``})` : undefined,
  );
  const order = f.sort === "visits" ? [desc(visitCount)] : f.sort === "last" ? [sql`${balances.lastEarnedAt} desc nulls last`] : f.inactiveDays ? [asc(balances.lastEarnedAt)] : [desc(memberships.createdAt)];
  return tx.select({ id: memberships.id, name: memberships.name, phone: memberships.phone, joined: memberships.createdAt, units: balances.units, last: balances.lastEarnedAt, visits: visitCount, canText: sql<boolean>`${consents.id} is not null` })
    .from(memberships).innerJoin(balances, eq(balances.membershipId, memberships.id))
    .leftJoin(consents, and(eq(consents.tenantId, memberships.tenantId), eq(consents.membershipId, memberships.id), eq(consents.kind, "marketing"), isNull(consents.withdrawnAt)))
    .where(where).orderBy(...order, asc(memberships.id));
}

/** Up to 8 quick matches for a search box. Numbers are masked unless the caller is the owner. */
export async function findCustomers(tx: Tx, tenantId: string, q: string, strict: boolean) {
  const match = customerMatch(q, strict);
  if (!match) throw new AppError("input", "Type at least 2 letters or the last 4 digits.");
  return tx.select({ id: memberships.id, name: memberships.name, phone: memberships.phone, units: balances.units, last: balances.lastEarnedAt })
    .from(memberships).innerJoin(balances, eq(balances.membershipId, memberships.id))
    .where(and(eq(memberships.tenantId, tenantId), liveMember(), match))
    .orderBy(sql`${balances.lastEarnedAt} desc nulls last`, asc(memberships.name)).limit(8);
}

/** What one person did at the counter today: how many visits, and the last few customers, newest first. */
export async function staffToday(tx: Tx, tenantId: string, staffId: string) {
  const since = manilaToday();
  const mine = and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.staffId, staffId), gte(ledgerEntries.createdAt, since));
  const [{ n }] = await tx.select({ n: count() }).from(ledgerEntries).leftJoin(undo, eq(undo.reversesId, ledgerEntries.id)).where(and(mine, eq(ledgerEntries.kind, "earn"), isNull(undo.id))) as [{ n: number }];
  const recent = await tx.select({ id: memberships.id, name: memberships.name, phone: memberships.phone, at: sql<Date>`max(${ledgerEntries.createdAt})` })
    .from(ledgerEntries).innerJoin(memberships, eq(memberships.id, ledgerEntries.membershipId))
    .where(and(mine, liveMember(), sql`${ledgerEntries.kind} in ('earn', 'redeem')`)).groupBy(memberships.id, memberships.name, memberships.phone)
    .orderBy(sql`max(${ledgerEntries.createdAt}) desc`).limit(5);
  return { visits: n, recent };
}
export const customers = (tenantId: string, f: CustomerFilter) => withTenant(tenantId, async (tx) => {
  const rows = await customerQuery(tx, tenantId, f, await rewardsAlong(tx, tenantId)).limit(PAGE + 1).offset((f.page ?? 0) * PAGE);
  return { rows: rows.slice(0, PAGE), more: rows.length > PAGE };
});

const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }); // 2026-12-22
/** Every customer matching the filter, as spreadsheet rows. Logged, because it hands over personal data. */
export const exportCustomers = (tenantId: string, f: CustomerFilter, actor: string) => withTenant(tenantId, async (tx) => {
  await assertFeature(tx, tenantId, "export");
  const [rows, program] = await Promise.all([customerQuery(tx, tenantId, f, await rewardsAlong(tx, tenantId)), getActiveProgram(tx, tenantId)]);
  await audit(tx, tenantId, actor, "customers.exported", { count: rows.length, search: f.search ?? null, inactiveDays: f.inactiveDays ?? null });
  return [
    ["Name", "Mobile number", program.config.type === "spend_points" ? "Points" : "Stamps", "Joined", "Last visit", "Agreed to offers"],
    ...rows.map((r) => [r.name, localPhone(r.phone), r.units, isoDay.format(r.joined), r.last ? isoDay.format(r.last) : "", r.canText ? "Yes" : "No"]),
  ];
});

/** One customer for the owner: card, totals and the last 30 entries with who gave them. */
export const customerDetail = (tenantId: string, membershipId: string) => withTenant(tenantId, async (tx) => {
  const card = await getCard(tx, membershipId);
  if (!card || card.shop.id !== tenantId) return null;
  const [m] = await tx.select({ joined: memberships.createdAt, last: balances.lastEarnedAt, visits: visitCount, canText: sql<boolean>`${consents.id} is not null` })
    .from(memberships).innerJoin(balances, eq(balances.membershipId, memberships.id))
    .leftJoin(consents, and(eq(consents.tenantId, memberships.tenantId), eq(consents.membershipId, memberships.id), eq(consents.kind, "marketing"), isNull(consents.withdrawnAt)))
    .where(and(eq(memberships.tenantId, tenantId), eq(memberships.id, membershipId)));
  const history = await tx.select({ id: ledgerEntries.id, kind: ledgerEntries.kind, units: ledgerEntries.units, at: ledgerEntries.createdAt, reason: ledgerEntries.reason, reversesId: ledgerEntries.reversesId,
    quantityMilli: ledgerEntries.quantityMilli, amountCentavos: ledgerEntries.amountCentavos, staff: staff.name, reward: rewards.name })
    .from(ledgerEntries).leftJoin(staff, eq(staff.id, ledgerEntries.staffId)).leftJoin(rewards, eq(rewards.id, ledgerEntries.rewardId))
    .where(and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.membershipId, membershipId))).orderBy(desc(ledgerEntries.createdAt)).limit(30);
  return { card, ...m!, history };
});
