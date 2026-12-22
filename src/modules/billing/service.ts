import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { systemDb, type Tx } from "@/db/client";
import { adminLog, paymentSubmissions, plans, platformSettings, subscriptions } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { prepareImage } from "@/modules/media/service";
import { getEntitlements, GRACE_DAYS, stampingStatus } from "./entitlements";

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

/** What the owner's Plan page shows. Receipts stay out of it: only admins open them. */
export const billingStatus = (tenantId: string, now = new Date()) => withTenant(tenantId, async (tx) => {
  const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.tenantId, tenantId));
  const history = await tx.select({ id: paymentSubmissions.id, planId: paymentSubmissions.planId, months: paymentSubmissions.months, amountCentavos: paymentSubmissions.amountCentavos, method: paymentSubmissions.method, reference: paymentSubmissions.reference, status: paymentSubmissions.status, note: paymentSubmissions.note, createdAt: paymentSubmissions.createdAt, periodEndsAt: paymentSubmissions.periodEndsAt })
    .from(paymentSubmissions).where(eq(paymentSubmissions.tenantId, tenantId)).orderBy(desc(paymentSubmissions.createdAt)).limit(12);
  return {
    sub: sub ?? null, state: billingState(sub, now), plan: await getEntitlements(tx, tenantId, now),
    plans: await tx.select().from(plans).orderBy(plans.sort), history, pending: history.find((h) => h.status === "pending") ?? null,
  };
});

const submitInput = z.object({
  planId: z.enum(["starter", "pro"], "Choose a plan."),
  months: z.coerce.number().refine((m): m is (typeof MONTH_CHOICES)[number] => (MONTH_CHOICES as readonly number[]).includes(m), "Choose how many months."),
  method: z.enum(["gcash", "bank"], "Choose how you paid."),
  reference: z.string().trim().min(4, "Enter the reference number from your receipt.").max(40, "That reference number is too long."),
});
const isDuplicate = (e: unknown) => [e, (e as { cause?: unknown })?.cause].some((x) => (x as { code?: string })?.code === "23505");

/** The owner says they paid and attaches the receipt. The amount comes from the price list, so it can't be typed wrong. */
export async function submitPayment(o: { tenantId: string; userId: string }, raw: Record<string, unknown>, proof: Uint8Array) {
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
      const [plan] = await tx.select().from(plans).where(eq(plans.id, input.planId));
      const [row] = await tx.insert(paymentSubmissions).values({
        tenantId: o.tenantId, planId: plan!.id, months: input.months, amountCentavos: plan!.priceCentavos * input.months,
        method: input.method, reference: input.reference, referenceKey: key, proof: image.data, submittedBy: o.userId,
      }).returning({ id: paymentSubmissions.id });
      await audit(tx, o.tenantId, `owner:${o.userId}`, "payment.submitted", { paymentId: row!.id, planId: plan!.id, months: input.months });
      return row!.id;
    });
  } catch (e) {
    if (isDuplicate(e)) throw new AppError("payment_duplicate", "This reference number was already sent. If you think that's a mistake, contact Konek+.");
    throw e;
  }
}

const log = (tx: Tx, adminUserId: string, action: string, tenantId: string | null, detail: Record<string, unknown> = {}) =>
  tx.insert(adminLog).values({ adminUserId, action, tenantId, detail });
export { log as adminLogEntry };

/**
 * Approving twice extends once: only a payment still marked pending can be approved.
 * Paying for the plan the shop already has adds to its end date, trial days included. A different plan starts today.
 */
export async function approvePayment(adminUserId: string, paymentId: string, now = new Date()) {
  const db = await systemDb();
  return db.transaction(async (tx) => {
    const [p] = await tx.update(paymentSubmissions).set({ status: "approved", reviewedBy: adminUserId, reviewedAt: now })
      .where(and(eq(paymentSubmissions.id, paymentId), eq(paymentSubmissions.status, "pending"))).returning();
    if (!p) throw new AppError("already_reviewed", "This payment was already checked.");
    const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.tenantId, p.tenantId)).for("update");
    const keeps = sub && sub.planId === p.planId && sub.endsAt && sub.endsAt > now;
    const endsAt = addMonths(keeps ? sub.endsAt! : now, p.months);
    await tx.insert(subscriptions).values({ tenantId: p.tenantId, planId: p.planId, endsAt, isTrial: false })
      .onConflictDoUpdate({ target: subscriptions.tenantId, set: { planId: p.planId, endsAt, isTrial: false } });
    await tx.update(paymentSubmissions).set({ periodEndsAt: endsAt }).where(eq(paymentSubmissions.id, p.id));
    await log(tx, adminUserId, "payment.approved", p.tenantId, { paymentId: p.id, planId: p.planId, months: p.months, endsAt: endsAt.toISOString() });
    return endsAt;
  });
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
