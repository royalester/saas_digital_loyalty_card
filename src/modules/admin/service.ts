import "server-only";
import { and, count, desc, eq, gte, ilike, isNotNull, isNull, max, or, sql } from "drizzle-orm";
import { z } from "zod";
import { systemDb } from "@/db/client";
import { adminLog, balances, ledgerEntries, memberships, paymentSubmissions, plans, platformSettings, staff, staffDevices, subscriptions, tenants, tenantUsers } from "@/db/schema";
import { databaseUrl } from "@/db/url";
import type { Admin } from "@/lib/admin-session";
import { AppError } from "@/lib/errors";
import { maskPhone, normalizePhone } from "@/lib/phone";
import { accountAdmin } from "@/lib/supabase";
import { GRACE_DAYS } from "@/modules/billing/entitlements";
import { liveMember } from "@/modules/customers/live";
import { adminLogEntry as log, billingState, paymentSettingsInput } from "@/modules/billing/service";

/**
 * Everything here crosses shops, so it runs on the unrestricted connection and takes the signed-in Admin,
 * which only requireAdmin hands out. Customer names and numbers never appear in bulk: see lookupCustomer.
 */
const PAGE = 50;
const DAY = 86_400_000;
const reason = z.string().trim().min(3, "Write a short reason. It's saved in the admin log.").max(200);
const id = z.uuid();

export async function overview(now = new Date()) {
  const db = await systemDb();
  const subs = await db.select({ endsAt: subscriptions.endsAt, isTrial: subscriptions.isTrial }).from(subscriptions);
  const states = subs.map((s) => billingState(s, now));
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 8 * 3_600_000); // Manila month start
  const [paid] = await db.select({ sum: sql<number>`coalesce(sum(${paymentSubmissions.amountCentavos}), 0)::int` }).from(paymentSubmissions)
    .where(and(eq(paymentSubmissions.status, "approved"), gte(paymentSubmissions.reviewedAt, month)));
  return {
    shops: await db.$count(tenants),
    newThisWeek: await db.$count(tenants, gte(tenants.createdAt, new Date(now.getTime() - 7 * DAY))),
    suspended: await db.$count(tenants, isNotNull(tenants.suspendedAt)),
    trial: states.filter((s) => s === "trial").length,
    paying: states.filter((s) => s === "active" || s === "grace").length,
    customers: await db.$count(memberships, liveMember()),
    pendingPayments: await db.$count(paymentSubmissions, eq(paymentSubmissions.status, "pending")),
    collectedThisMonth: paid!.sum,
  };
}

export type ShopFilter = "all" | "trial" | "paying" | "free" | "suspended";
export async function listShops(f: { q?: string; filter?: ShopFilter; page?: number }, now = new Date()) {
  const db = await systemDb();
  const q = f.q?.trim().replace(/[\\%_]/g, "\\$&");
  const lastActivity = db.select({ tenantId: ledgerEntries.tenantId, at: max(ledgerEntries.createdAt).as("at") }).from(ledgerEntries).groupBy(ledgerEntries.tenantId).as("la");
  const customers = db.select({ tenantId: memberships.tenantId, n: count().as("n") }).from(memberships).where(liveMember()).groupBy(memberships.tenantId).as("mc");
  const rows = await db.select({
    id: tenants.id, name: tenants.name, slug: tenants.slug, shopType: tenants.shopType, createdAt: tenants.createdAt, suspendedAt: tenants.suspendedAt,
    planId: subscriptions.planId, endsAt: subscriptions.endsAt, isTrial: subscriptions.isTrial,
    customers: sql<number>`coalesce(${customers.n}, 0)::int`, lastActivity: lastActivity.at,
  }).from(tenants).leftJoin(subscriptions, eq(subscriptions.tenantId, tenants.id))
    .leftJoin(customers, eq(customers.tenantId, tenants.id)).leftJoin(lastActivity, eq(lastActivity.tenantId, tenants.id))
    .where(and(q ? or(ilike(tenants.name, `%${q}%`), ilike(tenants.slug, `%${q}%`)) : undefined, f.filter === "suspended" ? isNotNull(tenants.suspendedAt) : undefined))
    .orderBy(desc(tenants.createdAt), tenants.id);
  // Billing states depend on the time, so they are worked out here. Fine for thousands of shops; page in SQL beyond that.
  const shown = rows.map((r) => ({ ...r, state: billingState(r.endsAt === undefined ? undefined : { endsAt: r.endsAt, isTrial: !!r.isTrial }, now) }))
    .filter((r) => !f.filter || f.filter === "all" || f.filter === "suspended" || (f.filter === "paying" ? r.state === "active" || r.state === "grace" : r.state === f.filter));
  const page = f.page ?? 0;
  return { rows: shown.slice(page * PAGE, (page + 1) * PAGE), more: shown.length > (page + 1) * PAGE, total: shown.length };
}

/** Email addresses live in Supabase's account list, not in the shop tables. */
export async function accountsById(userIds: string[]) {
  const out = new Map<string, { email: string; disabled: boolean }>();
  if (!databaseUrl()) { for (const u of userIds) out.set(u, { email: "Sample owner (local)", disabled: false }); return out; }
  const wanted = new Set(userIds);
  for (let page = 1; wanted.size; page++) {
    const { data, error } = await accountAdmin().auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if (wanted.delete(u.id)) out.set(u.id, { email: u.email ?? "(no email)", disabled: !!u.banned_until && new Date(u.banned_until) > new Date() });
    if (data.users.length < 1000) break;
  }
  return out;
}

export async function shopDetail(tenantId: string, now = new Date()) {
  const db = await systemDb();
  const [shop] = await db.select().from(tenants).where(eq(tenants.id, id.parse(tenantId)));
  if (!shop) return null;
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.tenantId, shop.id));
  const owners = await db.select({ userId: tenantUsers.userId, role: tenantUsers.role }).from(tenantUsers).where(eq(tenantUsers.tenantId, shop.id));
  const accounts = await accountsById(owners.map((o) => o.userId));
  const [activity] = await db.select({ last: max(ledgerEntries.createdAt), visits30: sql<number>`(count(*) filter (where ${ledgerEntries.kind} = 'earn' and ${ledgerEntries.createdAt} >= ${new Date(now.getTime() - 30 * DAY)}))::int` })
    .from(ledgerEntries).where(eq(ledgerEntries.tenantId, shop.id));
  return {
    shop, sub: sub ?? null, state: billingState(sub, now),
    owners: owners.map((o) => ({ ...o, ...(accounts.get(o.userId) ?? { email: "(account not found)", disabled: false }) })),
    customers: await db.$count(memberships, and(eq(memberships.tenantId, shop.id), liveMember())),
    lastActivity: activity?.last ?? null, visits30: activity?.visits30 ?? 0,
    staff: await db.select({ id: staff.id, name: staff.name, role: staff.role, lockedUntil: staff.lockedUntil, failedAttempts: staff.failedAttempts }).from(staff)
      .where(and(eq(staff.tenantId, shop.id), eq(staff.active, true))).orderBy(staff.name),
    devices: await db.select({ id: staffDevices.id, name: staffDevices.name, pairedAt: staffDevices.pairedAt }).from(staffDevices)
      .where(and(eq(staffDevices.tenantId, shop.id), isNull(staffDevices.revokedAt), isNotNull(staffDevices.pairedAt))).orderBy(staffDevices.name),
    payments: await db.select({ id: paymentSubmissions.id, planId: paymentSubmissions.planId, kind: paymentSubmissions.kind, items: paymentSubmissions.items, months: paymentSubmissions.months, amountCentavos: paymentSubmissions.amountCentavos, reference: paymentSubmissions.reference, status: paymentSubmissions.status, createdAt: paymentSubmissions.createdAt })
      .from(paymentSubmissions).where(eq(paymentSubmissions.tenantId, shop.id)).orderBy(desc(paymentSubmissions.createdAt)).limit(10),
    log: await db.select().from(adminLog).where(eq(adminLog.tenantId, shop.id)).orderBy(desc(adminLog.createdAt)).limit(20),
    plans: await db.select().from(plans).orderBy(plans.sort),
  };
}

async function inShop(tenantId: string) {
  const db = await systemDb();
  const [shop] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, id.parse(tenantId)));
  if (!shop) throw new AppError("not_found", "That shop no longer exists.");
  return db;
}

export async function setSuspended(a: Admin, tenantId: string, suspend: boolean, why: string) {
  const r = reason.parse(why);
  const db = await inShop(tenantId);
  await db.transaction(async (tx) => {
    await tx.update(tenants).set(suspend ? { suspendedAt: new Date(), suspendReason: r } : { suspendedAt: null, suspendReason: null }).where(eq(tenants.id, tenantId));
    await log(tx, a.userId, suspend ? "shop.suspended" : "shop.resumed", tenantId, { reason: r });
  });
}

/** For corrections and goodwill, such as a longer trial. Normal renewals go through payment approval. */
export async function setPlan(a: Admin, tenantId: string, raw: { planId: string; endsOn: string; trial: boolean; reason: string }) {
  const input = z.object({
    planId: z.string(), trial: z.boolean(), reason,
    endsOn: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Pick a date, or leave it empty for no end."),
  }).parse(raw);
  const db = await inShop(tenantId);
  const [plan] = await db.select({ id: plans.id }).from(plans).where(eq(plans.id, input.planId));
  if (!plan) throw new AppError("input", "Choose a plan.");
  // The plan lasts to the end of the chosen day in Manila.
  const endsAt = input.endsOn ? new Date(`${input.endsOn}T23:59:59+08:00`) : null;
  await db.transaction(async (tx) => {
    await tx.insert(subscriptions).values({ tenantId, planId: plan.id, endsAt, isTrial: input.trial })
      .onConflictDoUpdate({ target: subscriptions.tenantId, set: { planId: plan.id, endsAt, isTrial: input.trial } });
    await log(tx, a.userId, "plan.set", tenantId, { planId: plan.id, endsAt: endsAt?.toISOString() ?? null, trial: input.trial, reason: input.reason });
  });
}

export async function unlockStaff(a: Admin, tenantId: string, staffId: string) {
  const db = await inShop(tenantId);
  await db.transaction(async (tx) => {
    const done = await tx.update(staff).set({ failedAttempts: 0, lockedUntil: null }).where(and(eq(staff.tenantId, tenantId), eq(staff.id, id.parse(staffId)))).returning({ id: staff.id });
    if (!done.length) throw new AppError("not_found", "That person isn't in this shop.");
    await log(tx, a.userId, "staff.unlocked", tenantId, { staffId });
  });
}

export async function disconnectDevice(a: Admin, tenantId: string, deviceId: string) {
  const db = await inShop(tenantId);
  await db.transaction(async (tx) => {
    const done = await tx.update(staffDevices).set({ revokedAt: new Date() }).where(and(eq(staffDevices.tenantId, tenantId), eq(staffDevices.id, id.parse(deviceId)), isNull(staffDevices.revokedAt))).returning({ id: staffDevices.id });
    if (!done.length) throw new AppError("not_found", "That phone is already disconnected.");
    await log(tx, a.userId, "device.disconnected", tenantId, { deviceId });
  });
}

/** Stops the owner signing in, for example after a stolen password. Their shop keeps working for staff and customers. */
export async function setOwnerDisabled(a: Admin, tenantId: string, userId: string, disabled: boolean, why: string) {
  const r = reason.parse(why);
  const db = await inShop(tenantId);
  const [link] = await db.select().from(tenantUsers).where(and(eq(tenantUsers.tenantId, tenantId), eq(tenantUsers.userId, id.parse(userId))));
  if (!link) throw new AppError("not_found", "That account doesn't manage this shop.");
  if (!databaseUrl()) throw new AppError("local", "Accounts can only be disabled online.");
  const { error } = await accountAdmin().auth.admin.updateUserById(userId, { ban_duration: disabled ? "876000h" : "none" });
  if (error) throw error;
  await db.insert(adminLog).values({ adminUserId: a.userId, action: disabled ? "owner.disabled" : "owner.enabled", tenantId, detail: { userId, reason: r } });
}

/**
 * Support lookup of one customer in one shop. Needs the exact number and a reason, and is always logged.
 * The log keeps only the last four digits, so it doesn't become a second copy of the customer list.
 */
export async function lookupCustomer(a: Admin, tenantId: string, rawPhone: string, why: string) {
  const r = reason.parse(why);
  const phone = normalizePhone(rawPhone);
  const db = await inShop(tenantId);
  return db.transaction(async (tx) => {
    const [m] = await tx.select({ id: memberships.id, name: memberships.name, phone: memberships.phone, joined: memberships.createdAt, units: balances.units, last: balances.lastEarnedAt, hasPhone: isNotNull(memberships.walletId) })
      .from(memberships).innerJoin(balances, eq(balances.membershipId, memberships.id)).where(and(eq(memberships.tenantId, tenantId), eq(memberships.phone, phone)));
    await log(tx, a.userId, "customer.lookup", tenantId, { phone: maskPhone(phone), found: !!m, reason: r });
    if (!m) return null;
    const [visits] = await tx.select({ n: count() }).from(ledgerEntries).where(and(eq(ledgerEntries.membershipId, m.id), eq(ledgerEntries.kind, "earn")));
    return { ...m, visits: visits!.n };
  });
}

export async function listPayments(status: "pending" | "approved" | "rejected", limit = 50) {
  const db = await systemDb();
  return db.select({
    id: paymentSubmissions.id, tenantId: paymentSubmissions.tenantId, shop: tenants.name, planId: paymentSubmissions.planId, plan: plans.name, kind: paymentSubmissions.kind, items: paymentSubmissions.items, shownCentavos: paymentSubmissions.shownCentavos, months: paymentSubmissions.months,
    amountCentavos: paymentSubmissions.amountCentavos, method: paymentSubmissions.method, reference: paymentSubmissions.reference, note: paymentSubmissions.note,
    createdAt: paymentSubmissions.createdAt, reviewedAt: paymentSubmissions.reviewedAt, periodEndsAt: paymentSubmissions.periodEndsAt,
  }).from(paymentSubmissions).innerJoin(tenants, eq(tenants.id, paymentSubmissions.tenantId)).innerJoin(plans, eq(plans.id, paymentSubmissions.planId)).where(eq(paymentSubmissions.status, status))
    .orderBy(status === "pending" ? paymentSubmissions.createdAt : desc(paymentSubmissions.reviewedAt)).limit(limit);
}

export async function paymentProof(paymentId: string) {
  const db = await systemDb();
  const [p] = await db.select({ proof: paymentSubmissions.proof }).from(paymentSubmissions).where(eq(paymentSubmissions.id, id.parse(paymentId)));
  return p?.proof ?? null;
}

export async function saveSettings(a: Admin, raw: Record<string, unknown>) {
  const value = paymentSettingsInput.parse(raw);
  if (!!value.gcashName !== !!value.gcashNumber) throw new AppError("input", "Fill in both the GCash name and number, or leave both empty.");
  if (new Set([!!value.bankName, !!value.bankAccountName, !!value.bankAccountNumber]).size > 1) throw new AppError("input", "Fill in all three bank details, or leave all empty.");
  const db = await systemDb();
  await db.transaction(async (tx) => {
    await tx.insert(platformSettings).values({ key: "payment", value }).onConflictDoUpdate({ target: platformSettings.key, set: { value, updatedAt: new Date() } });
    await log(tx, a.userId, "settings.payment", null, {});
  });
}

export async function recentLog(limit = 50) {
  const db = await systemDb();
  return db.select({ id: adminLog.id, action: adminLog.action, detail: adminLog.detail, createdAt: adminLog.createdAt, adminUserId: adminLog.adminUserId, shop: tenants.name, tenantId: adminLog.tenantId })
    .from(adminLog).leftJoin(tenants, eq(tenants.id, adminLog.tenantId)).orderBy(desc(adminLog.createdAt)).limit(limit);
}

/** The Overview's to-do list: each item is something the admin can act on now. */
export async function needsAttention(now = new Date()) {
  const db = await systemDb();
  const rows = await db.select({ id: tenants.id, name: tenants.name, suspendedAt: tenants.suspendedAt, suspendReason: tenants.suspendReason, endsAt: subscriptions.endsAt, isTrial: subscriptions.isTrial })
    .from(tenants).leftJoin(subscriptions, eq(subscriptions.tenantId, tenants.id)).orderBy(tenants.name);
  const soon = now.getTime() + 3 * DAY;
  const withState = rows.map((r) => ({ ...r, state: billingState(r.endsAt === null && r.isTrial === null ? undefined : { endsAt: r.endsAt, isTrial: !!r.isTrial }, now) }));
  return {
    payments: await db.$count(paymentSubmissions, eq(paymentSubmissions.status, "pending")),
    grace: withState.filter((r) => r.state === "grace").map((r) => ({ id: r.id, name: r.name, date: new Date(r.endsAt!.getTime() + GRACE_DAYS * DAY) })),
    trialsEnding: withState.filter((r) => r.state === "trial" && r.endsAt && r.endsAt.getTime() <= soon).map((r) => ({ id: r.id, name: r.name, date: r.endsAt! })),
    paused: withState.filter((r) => r.suspendedAt).map((r) => ({ id: r.id, name: r.name, date: r.suspendedAt!, reason: r.suspendReason })),
  };
}

/** The header search: shop name or web address, or an owner's email when the text has an "@". Never customers. */
export async function searchShops(raw: string) {
  const db = await systemDb();
  const q = raw.trim().slice(0, 80);
  if (q.length < 2) throw new AppError("input", "Type at least 2 letters.");
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  let byOwner: string[] = [];
  if (q.includes("@") && databaseUrl()) {
    const users: string[] = [];
    for (let page = 1; ; page++) {
      const { data, error } = await accountAdmin().auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      for (const u of data.users) if (u.email?.toLowerCase().includes(q.toLowerCase())) users.push(u.id);
      if (data.users.length < 1000) break;
    }
    if (users.length) byOwner = (await db.select({ id: tenantUsers.tenantId }).from(tenantUsers).where(sql`${tenantUsers.userId} in ${users}`)).map((r) => r.id);
  }
  const rows = await db.select({ id: tenants.id, name: tenants.name, slug: tenants.slug, shopType: tenants.shopType }).from(tenants)
    .where(or(ilike(tenants.name, like), ilike(tenants.slug, like), byOwner.length ? sql`${tenants.id} in ${byOwner}` : undefined))
    .orderBy(tenants.name).limit(8);
  return rows;
}

const LOG_GROUPS = {
  payments: ["payment.approved", "payment.rejected"], plans: ["plan.set", "plan.created", "plan.changed", "plan.retired", "plan.restored"], features: ["feature.changed", "feature.override", "feature.override_removed"], shops: ["shop.suspended", "shop.resumed"],
  support: ["staff.unlocked", "device.disconnected", "owner.disabled", "owner.enabled"], customers: ["customer.lookup"], settings: ["settings.payment"],
} as const;
export type LogGroup = keyof typeof LOG_GROUPS;
export const logGroups = Object.keys(LOG_GROUPS) as LogGroup[];
/** The full admin log, a page at a time, optionally one kind of action. */
export async function adminLogPage(f: { group?: LogGroup; page?: number }) {
  const db = await systemDb();
  const page = f.page ?? 0;
  const rows = await db.select({ id: adminLog.id, action: adminLog.action, detail: adminLog.detail, createdAt: adminLog.createdAt, shop: tenants.name, tenantId: adminLog.tenantId })
    .from(adminLog).leftJoin(tenants, eq(tenants.id, adminLog.tenantId))
    .where(f.group ? sql`${adminLog.action} in ${[...LOG_GROUPS[f.group]]}` : undefined)
    .orderBy(desc(adminLog.createdAt), desc(adminLog.id)).limit(PAGE + 1).offset(page * PAGE);
  return { rows: rows.slice(0, PAGE), more: rows.length > PAGE };
}
