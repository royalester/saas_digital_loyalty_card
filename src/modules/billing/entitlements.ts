import { and, eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { decideAccess, FEATURES, isOn, type Access, type FeatureKey } from "@/config/features";
import { branches, features, memberships, planFeatures, plans, staff, subscriptionAddons, subscriptions, tenantFeatures, tenants } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { liveMember } from "@/modules/customers/live";

import { GRACE_DAYS, STAMP_GRACE_DAYS } from "@/config/plan-rules";

export { GRACE_DAYS, STAMP_GRACE_DAYS };
const GRACE_MS = GRACE_DAYS * 86_400_000;

type Sub = { planId: string; endsAt: Date | null; isTrial: boolean };
/** The plan in force. Trials end on time; paid plans get a 7-day grace period. */
export const planInForce = (sub: Sub | undefined | null, now = new Date()) =>
  sub && (!sub.endsAt || now.getTime() < sub.endsAt.getTime() + (sub.isTrial ? 0 : GRACE_MS)) ? sub.planId : "free";
const notOver = (end: Date | null, now: Date) => !end || end > now;
/** Add-ons need a paid plan under them, and stop with it. */
export const addonLive = (planId: string, addon: { endsAt: Date | null } | undefined, now = new Date()) => planId !== "free" && !!addon && notOver(addon.endsAt, now);
export const overrideLive = (o: { allowed: boolean; endsAt: Date | null } | undefined, now = new Date()) => (o && notOver(o.endsAt, now) ? o.allowed : null);

/** This file is the only place that decides what a shop's plan allows. */
export async function getEntitlements(tx: Tx, tenantId: string, now = new Date()) {
  const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.tenantId, tenantId));
  const [plan] = await tx.select().from(plans).where(eq(plans.id, planInForce(sub, now)));
  return plan!;
}

export type AccessMap = Record<FeatureKey, Access>;
/** What this shop can use, and why. Works for the shop role and the customer's phone. */
export async function shopAccess(tx: Tx, tenantId: string, now = new Date()): Promise<AccessMap> {
  const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.tenantId, tenantId));
  const planId = planInForce(sub, now);
  const rows = await tx.select({
    key: features.key, enabled: features.enabled, inPlan: planFeatures.planId,
    addon: subscriptionAddons.featureKey, addonEnds: subscriptionAddons.endsAt, allowed: tenantFeatures.allowed, overrideEnds: tenantFeatures.endsAt,
  }).from(features)
    .leftJoin(planFeatures, and(eq(planFeatures.featureKey, features.key), eq(planFeatures.planId, planId)))
    .leftJoin(subscriptionAddons, and(eq(subscriptionAddons.featureKey, features.key), eq(subscriptionAddons.tenantId, tenantId)))
    .leftJoin(tenantFeatures, and(eq(tenantFeatures.featureKey, features.key), eq(tenantFeatures.tenantId, tenantId)));
  return Object.fromEntries(FEATURES.map((key) => {
    const r = rows.find((x) => x.key === key);
    if (!r) return [key, "off"];
    return [key, decideAccess({
      enabled: r.enabled, inPlan: r.inPlan !== null,
      addon: addonLive(planId, r.addon ? { endsAt: r.addonEnds } : undefined, now),
      override: overrideLive(r.allowed === null ? undefined : { allowed: r.allowed, endsAt: r.overrideEnds }, now),
    })];
  })) as AccessMap;
}
export const hasFeature = async (tx: Tx, tenantId: string, key: FeatureKey, now = new Date()) => isOn((await shopAccess(tx, tenantId, now))[key]);
/** For owner actions. The screens hide what's locked; this is the real lock. */
export async function assertFeature(tx: Tx, tenantId: string, key: FeatureKey) {
  if (!(await hasFeature(tx, tenantId, key))) throw new AppError("feature_locked", "Your plan doesn't include this. See the Plan page.");
}

/**
 * pausesAt is set only for an unpaid shop with more cards than the Free plan allows: stamping stops on that date.
 * Shops that fit the Free plan never pause. Nothing is deleted, and rewards already earned can still be claimed.
 */
export async function stampingStatus(tx: Tx, tenantId: string, now = new Date()) {
  const [sub] = await tx.select({ endsAt: subscriptions.endsAt }).from(subscriptions).where(eq(subscriptions.tenantId, tenantId));
  const [free] = await tx.select({ maxMembers: plans.maxMembers }).from(plans).where(eq(plans.id, "free"));
  const limit = free?.maxMembers ?? null;
  const ended = !sub || (sub.endsAt !== null && sub.endsAt <= now);
  if (!ended || limit === null) return { pausesAt: null, paused: false, members: 0, limit };
  const members = await tx.$count(memberships, and(eq(memberships.tenantId, tenantId), liveMember()));
  if (members <= limit) return { pausesAt: null, paused: false, members, limit };
  const pausesAt = new Date((sub?.endsAt?.getTime() ?? 0) + STAMP_GRACE_DAYS * 86_400_000);
  return { pausesAt, paused: now >= pausesAt, members, limit };
}
export async function assertCanStamp(tx: Tx, tenantId: string, now = new Date()) {
  if ((await stampingStatus(tx, tenantId, now)).paused)
    throw new AppError("plan_stamps_paused", "Stamps are paused because this shop's plan has ended. The owner can renew it. Customers can still claim rewards they already have.");
}

/** Only new sign-ups are blocked here. Stamping has its own, later limit: see stampingStatus. */
export async function assertCanAddMember(tx: Tx, tenantId: string) {
  const plan = await getEntitlements(tx, tenantId);
  if (plan.maxMembers !== null && (await tx.$count(memberships, and(eq(memberships.tenantId, tenantId), liveMember()))) >= plan.maxMembers)
    throw new AppError("plan_members", "This shop can't accept new cards right now. Please ask the staff.");
}
/** People already added keep working after a downgrade; only adding more is blocked. */
export async function assertCanAddStaff(tx: Tx, tenantId: string) {
  // One at a time per shop, so two taps at once can't both take the last place.
  await tx.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, tenantId)).for("update");
  const plan = await getEntitlements(tx, tenantId);
  if (plan.maxStaff !== null && (await tx.$count(staff, and(eq(staff.tenantId, tenantId), eq(staff.active, true)))) >= plan.maxStaff)
    throw new AppError("plan_staff", `Your plan allows up to ${plan.maxStaff} staff. Remove someone or upgrade on the Plan page.`);
}
export async function assertCanAddBranch(tx: Tx, tenantId: string) {
  const plan = await getEntitlements(tx, tenantId);
  if ((await tx.$count(branches, eq(branches.tenantId, tenantId))) >= plan.maxBranches)
    throw new AppError("plan_branches", `Your ${plan.name} plan allows ${plan.maxBranches} branch${plan.maxBranches > 1 ? "es" : ""}.`);
}
