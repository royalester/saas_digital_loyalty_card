import { and, asc, count, desc, eq, gte, ilike, isNull, lt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { balances, consents, ledgerEntries, memberships, rewards, staff } from "@/db/schema";
import type { Tx } from "@/db/client";
import { withTenant } from "@/db/with-tenant";
import { localPhone } from "@/lib/phone";
import { audit } from "@/modules/audit/service";
import { getActiveProgram } from "@/modules/programs/queries";
import { getEntitlements } from "@/modules/billing/entitlements";

const ago = (days: number) => new Date(Date.now() - days * 86_400_000);
/** Midnight in Manila, which is always UTC+8. */
export const manilaToday = (now = Date.now()) => new Date(Math.floor((now + 8 * 3_600_000) / 86_400_000) * 86_400_000 - 8 * 3_600_000);
const undo = alias(ledgerEntries, "undo");

export const overview = (tenantId: string) => withTenant(tenantId, async (tx) => {
  const entry = (kind: "earn" | "redeem", since: Date) => and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.kind, kind), gte(ledgerEntries.createdAt, since), isNull(undo.id));
  const total = async (kind: "earn" | "redeem", since: Date) => (await tx.select({ n: count() }).from(ledgerEntries).leftJoin(undo, eq(undo.reversesId, ledgerEntries.id)).where(entry(kind, since)))[0]!.n;
  const perMember = tx.select({ id: ledgerEntries.membershipId, n: count().as("n") }).from(ledgerEntries).leftJoin(undo, eq(undo.reversesId, ledgerEntries.id)).where(entry("earn", ago(30))).groupBy(ledgerEntries.membershipId).as("m");
  const [visitors] = await tx.select({ all: count(), repeat: sql<number>`(count(*) filter (where ${perMember.n} > 1))::int` }).from(perMember);
  return {
    members: await tx.$count(memberships, eq(memberships.tenantId, tenantId)),
    today: await total("earn", manilaToday()),
    visits: await total("earn", ago(30)),
    redeemed: await total("redeem", ago(30)),
    visitors: visitors!.all,
    repeat: visitors!.repeat,
    lapsed: await tx.$count(balances, and(eq(balances.tenantId, tenantId), lt(balances.lastEarnedAt, ago(30)))),
    plan: await getEntitlements(tx, tenantId),
    recent: await tx.select({ id: ledgerEntries.id, kind: ledgerEntries.kind, units: ledgerEntries.units, at: ledgerEntries.createdAt, reason: ledgerEntries.reason, customer: memberships.name, staff: staff.name, reward: rewards.name })
      .from(ledgerEntries).innerJoin(memberships, eq(memberships.id, ledgerEntries.membershipId)).leftJoin(staff, eq(staff.id, ledgerEntries.staffId)).leftJoin(rewards, eq(rewards.id, ledgerEntries.rewardId))
      .where(eq(ledgerEntries.tenantId, tenantId)).orderBy(desc(ledgerEntries.createdAt)).limit(12),
  };
});

export const PAGE = 50;
export type CustomerFilter = { search?: string; inactiveDays?: number; page?: number };
function customerQuery(tx: Tx, tenantId: string, f: CustomerFilter) {
  const q = f.search?.trim();
  const digits = q?.replace(/\D/g, "").replace(/^(63|0)/, "");
  const where = and(
    eq(memberships.tenantId, tenantId),
    q ? or(ilike(memberships.name, `%${q.replace(/[\\%_]/g, "\\$&")}%`), digits ? ilike(memberships.phone, `%${digits}%`) : undefined) : undefined,
    f.inactiveDays ? lt(balances.lastEarnedAt, ago(f.inactiveDays)) : undefined,
  );
  return tx.select({ id: memberships.id, name: memberships.name, phone: memberships.phone, joined: memberships.createdAt, units: balances.units, last: balances.lastEarnedAt, canText: sql<boolean>`${consents.id} is not null` })
    .from(memberships).innerJoin(balances, eq(balances.membershipId, memberships.id))
    .leftJoin(consents, and(eq(consents.tenantId, memberships.tenantId), eq(consents.membershipId, memberships.id), eq(consents.kind, "marketing"), isNull(consents.withdrawnAt)))
    .where(where).orderBy(f.inactiveDays ? asc(balances.lastEarnedAt) : desc(memberships.createdAt), asc(memberships.id));
}
export const customers = (tenantId: string, f: CustomerFilter) => withTenant(tenantId, async (tx) => {
  const rows = await customerQuery(tx, tenantId, f).limit(PAGE + 1).offset((f.page ?? 0) * PAGE);
  return { rows: rows.slice(0, PAGE), more: rows.length > PAGE };
});

const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }); // 2026-12-22
/** Every customer matching the filter, as spreadsheet rows. Logged, because it hands over personal data. */
export const exportCustomers = (tenantId: string, f: CustomerFilter, actor: string) => withTenant(tenantId, async (tx) => {
  const [rows, program] = await Promise.all([customerQuery(tx, tenantId, f), getActiveProgram(tx, tenantId)]);
  await audit(tx, tenantId, actor, "customers.exported", { count: rows.length, search: f.search ?? null, inactiveDays: f.inactiveDays ?? null });
  return [
    ["Name", "Mobile number", program.config.type === "spend_points" ? "Points" : "Stamps", "Joined", "Last visit", "Agreed to offers"],
    ...rows.map((r) => [r.name, localPhone(r.phone), r.units, isoDay.format(r.joined), r.last ? isoDay.format(r.last) : "", r.canText ? "Yes" : "No"]),
  ];
});
