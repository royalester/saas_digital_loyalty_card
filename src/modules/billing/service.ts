import "server-only";
import { and, desc, eq, isNull, notInArray } from "drizzle-orm";
import { z } from "zod";
import { systemDb, type Tx } from "@/db/client";
import { FEATURES, isFeature, type FeatureKey } from "@/config/features";
import { adminLog, features, paymentSubmissions, planFeatures, plans, platformSettings, subscriptionAddons, subscriptions } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { prepareImage } from "@/modules/media/service";
import { addonLive, getEntitlements, GRACE_DAYS, planInForce, shopAccess, stampingStatus } from "./entitlements";
import { quote } from "./quote";

export const MONTH_CHOICES = [1, 3, 6, 12] as const;
const DAY = 86_400_000;

export const paymentSettingsInput = z.object({
  gcashName: z.string().trim().max(60).default(""),
  gcashNumber: z.string().trim().max(20).default(""),
  bankName: z.string().trim().max(60).default(""),
  bankAccountName: z.string().trim().max(60).default(""),
  bankAccountNumber: z.string().trim().max(30).default(""),
  note: z.string().trim().max(300).default(""),
});
export type PaymentSettings = z.infer<typeof paymentSettingsInput>;
export const acceptsGcash = (s: PaymentSettings | null) => !!(s?.gcashName && s.gcashNumber);
export const acceptsBank = (s: PaymentSettings | null) => !!(s?.bankName && s.bankAccountName && s.bankAccountNumber);

export async function paymentSettings(): Promise<PaymentSettings | null> {
  const db = await systemDb();
  const [row] = await db.select().from(platformSettings).where(eq(platformSettings.key, "payment"));
  return row ? paymentSettingsInput.parse(row.value) : null;
}

/** "GCash ref 1234 5678-90" and "123456789 0" are the same receipt. */
export const referenceKey = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Same day next month; 31 January plus one month is 28 or 29 February. */
export function addMonths(d: Date, n: number) {
  const r = new Date(d);
  const day = r.getUTCDate();
  r.setUTCMonth(r.getUTCMonth() + n);
  if (r.getUTCDate() < day) r.setUTCDate(0);
  return r;
}

export type BillingState = "trial" | "active" | "grace" | "free";
export function billingState(sub: { endsAt: Date | null; isTrial: boolean } | undefined, now = new Date()): BillingState {
  if (!sub) return "free";
  if (!sub.endsAt || sub.endsAt > now) return sub.isTrial ? "trial" : "active";
  return !sub.isTrial && now.getTime() < sub.endsAt.getTime() + GRACE_DAYS * DAY ? "grace" : "free";
}

/** Every plan with what it includes, and every feature with its add-on price. Features turned off everywhere are left out. */
export async function priceList(tx: Tx) {
  const [planRows, featureRows, links] = [await tx.select().from(plans).orderBy(plans.sort, plans.priceCentavos), await tx.select().from(features), await tx.select().from(planFeatures)];
  const list = FEATURES.flatMap((key) => featureRows.find((f) => f.key === key && f.enabled) ?? []);
  const on = new Set<string>(list.map((f) => f.key));
  return {
    plans: planRows.map((p) => ({ ...p, features: links.filter((l) => l.planId === p.id && on.has(l.featureKey)).map((l) => l.featureKey) })),
    features: list,
  };
}
export type PriceList = Awaited<ReturnType<typeof priceList>>;

type SubRow = typeof subscriptions.$inferSelect;
/** Days already paid for on the plan the shop is on now. Trial days are a gift, so they count as none. */
const paidDaysLeft = (sub: SubRow | undefined, now: Date) =>
  sub && sub.planId !== "free" && billingState(sub, now) === "active" && sub.endsAt ? Math.ceil((sub.endsAt.getTime() - now.getTime()) / DAY) : 0;
async function heldAddons(tx: Tx, tenantId: string, sub: SubRow | undefined, now: Date) {
  const planId = planInForce(sub, now);
  const rows = await tx.select().from(subscriptionAddons).where(eq(subscriptionAddons.tenantId, tenantId));
  return rows.filter((a) => addonLive(planId, a, now));
}

const coveredDays = (held: { featureKey: string; endsAt: Date | null }[], daysLeft: number, now: Date) =>
  Object.fromEntries(held.map((a) => [a.featureKey, a.endsAt ? Math.min(daysLeft, Math.ceil((a.endsAt.getTime() - now.getTime()) / DAY)) : daysLeft]));

/** What the owner's Plan page shows. Receipts stay out of it: only admins open them. */
export const billingStatus = (tenantId: string, now = new Date()) => withTenant(tenantId, async (tx) => {
  const list = await priceList(tx);
  const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.tenantId, tenantId));
  const history = await tx.select({ id: paymentSubmissions.id, planId: paymentSubmissions.planId, kind: paymentSubmissions.kind, items: paymentSubmissions.items, months: paymentSubmissions.months, amountCentavos: paymentSubmissions.amountCentavos, method: paymentSubmissions.method, reference: paymentSubmissions.reference, status: paymentSubmissions.status, note: paymentSubmissions.note, createdAt: paymentSubmissions.createdAt, periodEndsAt: paymentSubmissions.periodEndsAt })
    .from(paymentSubmissions).where(eq(paymentSubmissions.tenantId, tenantId)).orderBy(desc(paymentSubmissions.createdAt)).limit(12);
  const plan = await getEntitlements(tx, tenantId, now);
  const held = await heldAddons(tx, tenantId, sub, now), daysLeft = paidDaysLeft(sub, now);
  return {
    sub: sub ?? null, state: billingState(sub, now), plan,
    // Retired plans stay visible only to shops still on them.
    plans: list.plans.filter((p) => p.active || p.id === plan.id), features: list.features, access: await shopAccess(tx, tenantId, now),
    stampLimit: list.plans.find((p) => p.id === "free")?.maxMembers ?? null,
    daysLeft, covered: coveredDays(held, daysLeft, now), held: held.map((a) => ({ key: a.featureKey, endsAt: a.endsAt })), history, pending: history.find((h) => h.status === "pending") ?? null,
  };
});

const submitInput = z.object({
  kind: z.enum(["plan", "addons"]).default("plan"),
  planId: z.string("Choose a plan.").default(""),
  months: z.coerce.number().default(0),
  addons: z.array(z.string()).max(50).default([]),
  /** The total on the owner's screen. Only compared, never trusted. */
  shown: z.coerce.number().int().min(0).max(1_000_000_000).optional().catch(undefined),
  method: z.enum(["gcash", "bank"], "Choose how you paid."),
  reference: z.string().trim().min(4, "Enter the reference number from your receipt.").max(40, "That reference number is too long."),
}).refine((f) => f.kind === "addons" || (MONTH_CHOICES as readonly number[]).includes(f.months), "Choose how many months.");
const isDuplicate = (e: unknown) => [e, (e as { cause?: unknown })?.cause].some((x) => (x as { code?: string })?.code === "23505");

/** The owner says they paid and attaches the receipt. The amount comes from the price list, so it can't be typed wrong. */
export async function submitPayment(o: { tenantId: string; userId: string }, raw: Record<string, unknown>, proof: Uint8Array, now = new Date()) {
  const input = submitInput.parse(raw);
  const key = referenceKey(input.reference);
  if (key.length < 4) throw new AppError("input", "Enter the reference number from your receipt.");
  const settings = await paymentSettings();
  if (input.method === "gcash" ? !acceptsGcash(settings) : !acceptsBank(settings)) throw new AppError("payments_closed", "That payment method isn't open yet.");
  if (!proof.byteLength) throw new AppError("input", "Attach a screenshot of your receipt.");
  const image = await prepareImage("photo", proof);
  try {
    return await withTenant(o.tenantId, async (tx) => {
      const [waiting] = await tx.select({ id: paymentSubmissions.id }).from(paymentSubmissions).where(and(eq(paymentSubmissions.tenantId, o.tenantId), eq(paymentSubmissions.status, "pending")));
      if (waiting) throw new AppError("payment_pending", "We're still checking your last payment. You'll see the result here.");
      const { plan, months, items, total } = await priceOrder(tx, o.tenantId, input, now);
      const [row] = await tx.insert(paymentSubmissions).values({
        tenantId: o.tenantId, planId: plan.id, kind: input.kind, months, items, amountCentavos: total,
        shownCentavos: input.shown !== undefined && input.shown !== total ? input.shown : null,
        method: input.method, reference: input.reference, referenceKey: key, proof: image.data, submittedBy: o.userId,
      }).returning({ id: paymentSubmissions.id });
      await audit(tx, o.tenantId, `owner:${o.userId}`, "payment.submitted", { paymentId: row!.id, planId: plan.id, months, addons: input.addons });
      return row!.id;
    });
  } catch (e) {
    if (isDuplicate(e)) throw new AppError("payment_duplicate", "This reference number was already sent. If you think that's a mistake, contact Konek+.");
    throw e;
  }
}

/** Checks what the owner picked against today's price list and works out the total. */
async function priceOrder(tx: Tx, tenantId: string, input: z.infer<typeof submitInput>, now: Date) {
  const list = await priceList(tx);
  const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.tenantId, tenantId));
  const days = paidDaysLeft(sub, now);
  const adding = input.kind === "addons";
  if (adding && !days) throw new AppError("addon_needs_plan", "Add-ons go on top of a paid plan. Choose a plan first.");
  const plan = list.plans.find((p) => p.id === (adding ? sub!.planId : input.planId));
  if (!plan || (!adding && (!plan.active || plan.priceCentavos <= 0))) throw new AppError("input", "Choose a plan.");
  const daysLeft = plan.id === sub?.planId ? days : 0;
  const covered = coveredDays(await heldAddons(tx, tenantId, sub, now), daysLeft, now);
  const chosen = [...new Set(input.addons)].map((key) => {
    const f = list.features.find((x) => x.key === key && x.sellable);
    if (!f || plan.features.includes(f.key) || (adding && covered[f.key] === daysLeft)) throw new AppError("addon_unavailable", "One of those add-ons isn't available for this plan. Refresh the page and choose again.");
    return { key: f.key, name: f.copy.en?.name || f.key, centavos: f.priceCentavos };
  });
  if (adding && !chosen.length) throw new AppError("input", "Choose at least one add-on.");
  const months = adding ? 0 : input.months;
  return { plan, months, ...quote({ kind: input.kind, plan: { key: plan.id, name: plan.name, centavos: plan.priceCentavos }, months, addons: chosen, daysLeft, covered }) };
}

const log = (tx: Tx, adminUserId: string, action: string, tenantId: string | null, detail: Record<string, unknown> = {}) =>
  tx.insert(adminLog).values({ adminUserId, action, tenantId, detail });
export { log as adminLogEntry };

/**
 * Approving twice extends once: only a payment still marked pending can be approved.
 * Paying for the plan the shop already has adds to its end date, trial days included. A different plan starts today.
 * Add-ons in the payment end with the plan. Ones left out of a renewal run to the end of what was already paid.
 */
export async function approvePayment(adminUserId: string, paymentId: string, now = new Date()): Promise<Date | null> {
  const db = await systemDb();
  return db.transaction(async (tx) => {
    const [p] = await tx.update(paymentSubmissions).set({ status: "approved", reviewedBy: adminUserId, reviewedAt: now })
      .where(and(eq(paymentSubmissions.id, paymentId), eq(paymentSubmissions.status, "pending"))).returning();
    if (!p) throw new AppError("already_reviewed", "This payment was already checked.");
    const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.tenantId, p.tenantId)).for("update");
    const addons = p.items.flatMap((i) => (i.kind === "addon" && isFeature(i.key) ? [i.key] : []));
    if (p.kind === "addons") {
      if (!sub || sub.planId !== p.planId || billingState(sub, now) !== "active")
        throw new AppError("addon_plan_over", "This shop's plan has ended or changed, so the add-on has nothing to go on. Reject this payment, or sort out the plan first.");
      await holdAddons(tx, p.tenantId, addons);
      await tx.update(paymentSubmissions).set({ periodEndsAt: sub.endsAt }).where(eq(paymentSubmissions.id, p.id));
      await log(tx, adminUserId, "payment.approved", p.tenantId, { paymentId: p.id, planId: p.planId, addons });
      return sub.endsAt;
    }
    const keeps = sub && sub.planId === p.planId && sub.endsAt && sub.endsAt > now;
    const endsAt = addMonths(keeps ? sub.endsAt! : now, p.months);
    await tx.insert(subscriptions).values({ tenantId: p.tenantId, planId: p.planId, endsAt, isTrial: false })
      .onConflictDoUpdate({ target: subscriptions.tenantId, set: { planId: p.planId, endsAt, isTrial: false } });
    await tx.update(subscriptionAddons).set({ endsAt: sub?.endsAt ?? now })
      .where(and(eq(subscriptionAddons.tenantId, p.tenantId), isNull(subscriptionAddons.endsAt), addons.length ? notInArray(subscriptionAddons.featureKey, addons) : undefined));
    await holdAddons(tx, p.tenantId, addons);
    await tx.update(paymentSubmissions).set({ periodEndsAt: endsAt }).where(eq(paymentSubmissions.id, p.id));
    await log(tx, adminUserId, "payment.approved", p.tenantId, { paymentId: p.id, planId: p.planId, months: p.months, addons, endsAt: endsAt.toISOString() });
    return endsAt;
  });
}

async function holdAddons(tx: Tx, tenantId: string, keys: FeatureKey[]) {
  if (keys.length) await tx.insert(subscriptionAddons).values(keys.map((featureKey) => ({ tenantId, featureKey, endsAt: null })))
    .onConflictDoUpdate({ target: [subscriptionAddons.tenantId, subscriptionAddons.featureKey], set: { endsAt: null } });
}

export async function rejectPayment(adminUserId: string, paymentId: string, note: string, now = new Date()) {
  const reason = z.string().trim().min(3, "Tell the owner why, such as \"Amount doesn't match\".").max(200).parse(note);
  const db = await systemDb();
  return db.transaction(async (tx) => {
    const [p] = await tx.update(paymentSubmissions).set({ status: "rejected", note: reason, reviewedBy: adminUserId, reviewedAt: now })
      .where(and(eq(paymentSubmissions.id, paymentId), eq(paymentSubmissions.status, "pending"))).returning({ tenantId: paymentSubmissions.tenantId });
    if (!p) throw new AppError("already_reviewed", "This payment was already checked.");
    await log(tx, adminUserId, "payment.rejected", p.tenantId, { paymentId, note: reason });
  });
}

/** For the reminder at the top of every owner page: a trial about to end, a paid plan in its grace period, or stamps about to pause. */
export const planNotice = (tenantId: string, now = new Date()) => withTenant(tenantId, async (tx) => {
  const [sub] = await tx.select({ endsAt: subscriptions.endsAt, isTrial: subscriptions.isTrial }).from(subscriptions).where(eq(subscriptions.tenantId, tenantId));
  const state = billingState(sub, now);
  const end = sub?.endsAt ?? null;
  const daysLeft = end ? Math.ceil((end.getTime() - now.getTime()) / DAY) : null;
  const graceEnds = end && state === "grace" ? new Date(end.getTime() + GRACE_DAYS * DAY) : null;
  const stamps = await stampingStatus(tx, tenantId, now);
  return { state, endsAt: end, daysLeft, graceEnds, stamps, urgent: (state === "trial" && daysLeft !== null && daysLeft <= 3) || state === "grace" || !!stamps.pausesAt };
});
