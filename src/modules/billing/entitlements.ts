import { and, eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { branches, memberships, plans, subscriptions } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { liveMember } from "@/modules/customers/live";

import { GRACE_DAYS, STAMP_GRACE_DAYS } from "@/config/plan-rules";

export { GRACE_DAYS, STAMP_GRACE_DAYS };
const GRACE_MS = GRACE_DAYS * 86_400_000;

/** The only place that decides what a shop's plan allows. */
export async function getEntitlements(tx: Tx, tenantId: string, now = new Date()) {
  const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.tenantId, tenantId));
  // Trials end on time; paid plans get a 7-day grace period.
  const live = sub && (!sub.endsAt || now.getTime() < sub.endsAt.getTime() + (sub.isTrial ? 0 : GRACE_MS));
  const [plan] = await tx.select().from(plans).where(eq(plans.id, live ? sub.planId : "free"));
  return plan!;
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
export async function assertCanAddBranch(tx: Tx, tenantId: string) {
  const plan = await getEntitlements(tx, tenantId);
  if ((await tx.$count(branches, eq(branches.tenantId, tenantId))) >= plan.maxBranches)
    throw new AppError("plan_branches", `Your ${plan.name} plan allows ${plan.maxBranches} branch${plan.maxBranches > 1 ? "es" : ""}.`);
}
