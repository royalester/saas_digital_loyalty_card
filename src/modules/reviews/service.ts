import { and, avg, count, desc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { Tx } from "@/db/client";
import { ledgerEntries, memberships, reviews, type ReviewStatus } from "@/db/schema";
import { withTenant, withWallet } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { assertFeature, hasFeature } from "@/modules/billing/entitlements";

export const REVIEW_MAX = 500;
export const PUBLIC_PAGE = 20;

export const reviewInput = z.object({
  rating: z.coerce.number().int().min(1, "Choose 1 to 5 stars.").max(5, "Choose 1 to 5 stars."),
  body: z.string().trim().max(REVIEW_MAX, `Keep it under ${REVIEW_MAX} characters.`).default(""),
});

/** "Ana Maria Reyes" becomes "Ana R.": a real-sounding name that never shows the full name. */
export function publicName(full: string) {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Customer";
  const first = parts[0]!.slice(0, 20);
  const last = parts.length > 1 ? parts[parts.length - 1]![0] : "";
  return last ? `${first} ${last.toUpperCase()}.` : first;
}

const undo = alias(ledgerEntries, "undo");
/** A review needs at least one stamp or point given by the staff and not undone. */
async function hasVisited(tx: Tx, tenantId: string, membershipId: string) {
  const [v] = await tx.select({ id: ledgerEntries.id }).from(ledgerEntries).leftJoin(undo, eq(undo.reversesId, ledgerEntries.id))
    .where(and(eq(ledgerEntries.tenantId, tenantId), eq(ledgerEntries.membershipId, membershipId), eq(ledgerEntries.kind, "earn"), isNull(undo.id))).limit(1);
  return !!v;
}

/** The card's shop, read as the phone, so a phone can only ever reach its own cards. */
async function myCard(walletId: string, membershipId: string) {
  const [m] = await withWallet(walletId, (tx) => tx.select({ tenantId: memberships.tenantId }).from(memberships).where(eq(memberships.id, membershipId)));
  if (!m) throw new AppError("card_missing", "Card not found.");
  return m.tenantId;
}
/** The same check again inside the shop's transaction, in case the card moved phones in between. */
async function ownedLive(tx: Tx, tenantId: string, walletId: string, membershipId: string) {
  const [m] = await tx.select({ name: memberships.name }).from(memberships)
    .where(and(eq(memberships.tenantId, tenantId), eq(memberships.id, membershipId), eq(memberships.walletId, walletId), isNull(memberships.removedAt)));
  if (!m) throw new AppError("card_missing", "Card not found.");
  return m;
}

/** What the card screen shows: whether the customer can review yet, and their review if they wrote one. */
export async function myReview(walletId: string, membershipId: string) {
  const tenantId = await myCard(walletId, membershipId);
  return withTenant(tenantId, async (tx) => {
    await ownedLive(tx, tenantId, walletId, membershipId);
    const [r] = await tx.select({ rating: reviews.rating, body: reviews.body, status: reviews.status, displayName: reviews.displayName, updatedAt: reviews.updatedAt })
      .from(reviews).where(and(eq(reviews.tenantId, tenantId), eq(reviews.membershipId, membershipId)));
    const open = await hasFeature(tx, tenantId, "reviews");
    // A review written earlier stays visible to its writer, who can always delete it.
    return { open, canReview: open && (await hasVisited(tx, tenantId, membershipId)), review: r ?? null };
  });
}

/** Writes or rewrites the review. Either way it waits for the shop to approve it again. */
export async function saveMyReview(walletId: string, membershipId: string, raw: unknown) {
  const input = reviewInput.parse(raw);
  const tenantId = await myCard(walletId, membershipId);
  await withTenant(tenantId, async (tx) => {
    const m = await ownedLive(tx, tenantId, walletId, membershipId);
    if (!(await hasFeature(tx, tenantId, "reviews"))) throw new AppError("reviews_closed", "This shop isn't taking reviews right now.");
    if (!(await hasVisited(tx, tenantId, membershipId))) throw new AppError("review_no_visit", "You can review the shop after your first visit.");
    const now = new Date();
    const values = { rating: input.rating, body: input.body, displayName: publicName(m.name), status: "pending" as const, updatedAt: now, reviewedAt: null };
    await tx.insert(reviews).values({ tenantId, membershipId, ...values }).onConflictDoUpdate({ target: reviews.membershipId, set: values });
    await audit(tx, tenantId, "customer", "review.saved", { membershipId, rating: input.rating });
  });
}

export async function deleteMyReview(walletId: string, membershipId: string) {
  const tenantId = await myCard(walletId, membershipId);
  await withTenant(tenantId, async (tx) => {
    await ownedLive(tx, tenantId, walletId, membershipId);
    const gone = await tx.delete(reviews).where(and(eq(reviews.tenantId, tenantId), eq(reviews.membershipId, membershipId))).returning({ id: reviews.id });
    if (gone.length) await audit(tx, tenantId, "customer", "review.deleted", { membershipId });
  });
}

/** Used when a customer is removed: their review goes with their name and number. */
export const deleteReviewOf = (tx: Tx, tenantId: string, membershipId: string) =>
  tx.delete(reviews).where(and(eq(reviews.tenantId, tenantId), eq(reviews.membershipId, membershipId)));

/* ---------- Owner ---------- */

type Owner = { tenantId: string; userId: string };
export const reviewsForOwner = (o: Owner, status: ReviewStatus) => withTenant(o.tenantId, async (tx) => {
  const rows = await tx.select({ id: reviews.id, rating: reviews.rating, body: reviews.body, displayName: reviews.displayName, status: reviews.status, updatedAt: reviews.updatedAt, membershipId: reviews.membershipId })
    .from(reviews).where(and(eq(reviews.tenantId, o.tenantId), eq(reviews.status, status))).orderBy(desc(reviews.updatedAt)).limit(100);
  const counts = await tx.select({ status: reviews.status, n: count() }).from(reviews).where(eq(reviews.tenantId, o.tenantId)).groupBy(reviews.status);
  const n = (s: ReviewStatus) => counts.find((c) => c.status === s)?.n ?? 0;
  return { rows, counts: { pending: n("pending"), approved: n("approved"), rejected: n("rejected") } };
});
export const waitingReviews = (tenantId: string) =>
  withTenant(tenantId, async (tx) => ((await hasFeature(tx, tenantId, "reviews")) ? tx.$count(reviews, and(eq(reviews.tenantId, tenantId), eq(reviews.status, "pending"))) : 0));

export const decideReview = (o: Owner, reviewId: string, approve: boolean) => withTenant(o.tenantId, async (tx) => {
  await assertFeature(tx, o.tenantId, "reviews");
  const [r] = await tx.update(reviews).set({ status: approve ? "approved" : "rejected", reviewedAt: new Date() })
    .where(and(eq(reviews.tenantId, o.tenantId), eq(reviews.id, reviewId))).returning({ id: reviews.id });
  if (!r) throw new AppError("review_missing", "Review not found.");
  await audit(tx, o.tenantId, `owner:${o.userId}`, approve ? "review.approved" : "review.rejected", { reviewId });
});

/* ---------- Public ---------- */

/** Approved reviews only, newest first, with the average and how many of each star. Nothing while the shop's plan leaves reviews out. */
export const publicReviews = (tenantId: string, page = 0, size = PUBLIC_PAGE) => withTenant(tenantId, async (tx) => {
  const open = await hasFeature(tx, tenantId, "reviews");
  const shown = and(eq(reviews.tenantId, tenantId), eq(reviews.status, "approved"), open ? undefined : sql`false`);
  const [summary] = await tx.select({ n: count(), average: avg(reviews.rating) }).from(reviews).where(shown);
  const stars = await tx.select({ rating: reviews.rating, n: count() }).from(reviews).where(shown).groupBy(reviews.rating);
  const rows = await tx.select({ id: reviews.id, rating: reviews.rating, body: reviews.body, displayName: reviews.displayName, at: reviews.updatedAt })
    .from(reviews).where(shown).orderBy(desc(reviews.updatedAt), desc(reviews.id)).limit(size + 1).offset(page * size);
  const total = summary?.n ?? 0;
  return {
    open, total,
    average: total ? Math.round(Number(summary!.average) * 10) / 10 : null,
    stars: [5, 4, 3, 2, 1].map((s) => ({ stars: s, n: stars.find((x) => x.rating === s)?.n ?? 0 })),
    rows: rows.slice(0, size),
    more: rows.length > size,
  };
});
export type PublicReviews = Awaited<ReturnType<typeof publicReviews>>;
