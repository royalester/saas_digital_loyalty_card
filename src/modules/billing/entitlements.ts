import { eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { branches, memberships, plans, subscriptions } from "@/db/schema";
import { AppError } from "@/lib/errors";

export const GRACE_DAYS = 7;
const GRACE_MS = GRACE_DAYS * 86_400_000;

/** The only place that decides what a shop's plan allows. */
export async function getEntitlements(tx: Tx, tenantId: string, now = new Date()) {
  const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.tenantId, tenantId));
  // Trials end on time; paid plans get a 7-day grace period.
  const live = sub && (!sub.endsAt || now.getTime() < sub.endsAt.getTime() + (sub.isTrial ? 0 : GRACE_MS));
  const [plan] = await tx.select().from(plans).where(eq(plans.id, live ? sub.planId : "free"));
  return plan!;
}

/** Existing cards always keep working. Only new sign-ups are blocked. */
export async function assertCanAddMember(tx: Tx, tenantId: string) {
  const plan = await getEntitlements(tx, tenantId);
  if (plan.maxMembers !== null && (await tx.$count(memberships, eq(memberships.tenantId, tenantId))) >= plan.maxMembers)
    throw new AppError("plan_members", "This shop can't accept new cards right now. Please ask the staff.");
}
export async function assertCanAddBranch(tx: Tx, tenantId: string) {
  const plan = await getEntitlements(tx, tenantId);
  if ((await tx.$count(branches, eq(branches.tenantId, tenantId))) >= plan.maxBranches)
    throw new AppError("plan_branches", `Your ${plan.name} plan allows ${plan.maxBranches} branch${plan.maxBranches > 1 ? "es" : ""}.`);
}
