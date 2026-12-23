import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { legal } from "@/config/brand";
import { systemDb, type Tx } from "@/db/client";
import { balances, consents, ledgerEntries, memberships, rateLimits, recoveryTokens, wallets, walletSessions, tenants } from "@/db/schema";
import { withTenant, withWallet } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { normalizePhone } from "@/lib/phone";
import { hashSecret, newSecret } from "@/lib/tokens";
import { audit } from "@/modules/audit/service";
import { assertCanAddMember } from "@/modules/billing/entitlements";
import { deleteReviewOf } from "@/modules/reviews/service";
import { requireStaff, type Actor } from "@/modules/staff/service";

export const PRIVACY_NOTICE_VERSION = legal.noticeVersion;
export const WALLET_SECONDS = 400 * 86_400;
const RECOVERY_MINUTES = 10;

export async function createWallet() {
  const db = await systemDb();
  const token = newSecret();
  const walletId = await db.transaction(async (tx) => {
    const [w] = await tx.insert(wallets).values({}).returning();
    await tx.insert(walletSessions).values({ walletId: w!.id, tokenHash: hashSecret(token), expiresAt: new Date(Date.now() + WALLET_SECONDS * 1000) });
    return w!.id;
  });
  return { walletId, token };
}
export async function walletFromToken(token: string) {
  const db = await systemDb();
  const [s] = await db.select({ id: walletSessions.walletId }).from(walletSessions)
    .where(and(eq(walletSessions.tokenHash, hashSecret(token)), gt(walletSessions.expiresAt, new Date())));
  return s?.id ?? null;
}

export const joinInput = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(60),
  phone: z.string(),
  privacy: z.literal(true, "Please accept the privacy notice to get a card."),
  marketing: z.boolean().default(false),
});

/** An existing number never opens that card: anyone could type it. Staff must recover it instead. */
export async function joinShop(tenantId: string, walletId: string, raw: z.input<typeof joinInput>) {
  const input = joinInput.parse(raw);
  const phone = normalizePhone(input.phone);
  return withTenant(tenantId, async (tx) => {
    const [mine] = await tx.select({ id: memberships.id }).from(memberships)
      .where(and(eq(memberships.tenantId, tenantId), eq(memberships.walletId, walletId)));
    if (mine) return { status: "joined" as const, membershipId: mine.id };
    const [taken] = await tx.select({ id: memberships.id }).from(memberships)
      .where(and(eq(memberships.tenantId, tenantId), eq(memberships.phone, phone)));
    if (taken) return { status: "needs_recovery" as const };
    const [shop] = await tx.select({ suspendedAt: tenants.suspendedAt }).from(tenants).where(eq(tenants.id, tenantId));
    if (shop?.suspendedAt) throw new AppError("shop_paused", "This shop isn't giving out new cards right now.");
    await assertCanAddMember(tx, tenantId);
    const [m] = await tx.insert(memberships).values({ tenantId, walletId, name: input.name, phone })
      .onConflictDoNothing({ target: [memberships.tenantId, memberships.phone] }).returning({ id: memberships.id });
    if (!m) return { status: "needs_recovery" as const };
    await tx.insert(balances).values({ membershipId: m.id, tenantId });
    const kinds = input.marketing ? (["privacy", "marketing"] as const) : (["privacy"] as const);
    await tx.insert(consents).values(kinds.map((kind) => ({ tenantId, membershipId: m.id, kind, noticeVersion: PRIVACY_NOTICE_VERSION })));
    return { status: "joined" as const, membershipId: m.id };
  });
}

/** Staff have checked who the customer is. The code works once, for 10 minutes. */
export async function issueRecovery(actor: Actor, membershipId: string) {
  const { tenantId, staffId } = actor;
  const token = newSecret();
  await withTenant(tenantId, async (tx) => {
    await requireStaff(tx, actor);
    const [m] = await tx.select({ id: memberships.id }).from(memberships).where(and(eq(memberships.tenantId, tenantId), eq(memberships.id, membershipId)));
    if (!m) throw new AppError("card_missing", "Card not found.");
    await tx.insert(recoveryTokens).values({ tokenHash: hashSecret(token), tenantId, membershipId, staffId, expiresAt: new Date(Date.now() + RECOVERY_MINUTES * 60_000) });
    await audit(tx, tenantId, `staff:${staffId}`, "card.recovery_issued", { membershipId });
  });
  return token;
}

export async function redeemRecovery(tenantId: string, walletId: string, token: string) {
  return withTenant(tenantId, async (tx) => {
    // Checking and marking in one statement means two phones can't both succeed.
    const [r] = await tx.update(recoveryTokens).set({ usedAt: new Date() })
      .where(and(eq(recoveryTokens.tenantId, tenantId), eq(recoveryTokens.tokenHash, hashSecret(token)), isNull(recoveryTokens.usedAt), gt(recoveryTokens.expiresAt, new Date())))
      .returning();
    if (!r) throw new AppError("recovery_invalid", "This code was already used or has expired. Ask the staff for a new one.");
    await tx.update(memberships).set({ walletId }).where(and(eq(memberships.tenantId, tenantId), eq(memberships.id, r.membershipId)));
    await audit(tx, tenantId, `staff:${r.staffId}`, "card.recovered", { membershipId: r.membershipId });
    return r.membershipId;
  });
}

/* ---------- Privacy: removing a customer and their offers choice ---------- */

export const REMOVED_NAME = "Removed customer";
type Who = { tenantId: string; userId: string };

/**
 * Wipes the name and number, takes the card off the phone and withdraws every consent.
 * The visit history stays so the shop's totals remain right, but it no longer points to a person.
 * The number is freed, so the customer can join again later as a new card.
 */
async function removeMember(tx: Tx, tenantId: string, membershipId: string, actor: string, reason: string, walletId?: string) {
  const now = new Date();
  // Same lock as every stamp and reward, so none can land halfway through.
  await tx.select({ id: balances.membershipId }).from(balances).where(and(eq(balances.tenantId, tenantId), eq(balances.membershipId, membershipId))).for("update");
  const [m] = await tx.update(memberships).set({ name: REMOVED_NAME, phone: `removed:${membershipId}`, walletId: null, removedAt: now })
    .where(and(eq(memberships.tenantId, tenantId), eq(memberships.id, membershipId), isNull(memberships.removedAt), walletId ? eq(memberships.walletId, walletId) : undefined))
    .returning({ id: memberships.id });
  if (!m) throw new AppError("card_missing", "Card not found.");
  await tx.update(consents).set({ withdrawnAt: now }).where(and(eq(consents.tenantId, tenantId), eq(consents.membershipId, membershipId), isNull(consents.withdrawnAt)));
  await tx.update(recoveryTokens).set({ usedAt: now }).where(and(eq(recoveryTokens.tenantId, tenantId), eq(recoveryTokens.membershipId, membershipId), isNull(recoveryTokens.usedAt)));
  // The public review is theirs too, so it goes with their details.
  await deleteReviewOf(tx, tenantId, membershipId);
  await audit(tx, tenantId, actor, "customer.removed", { membershipId, reason });
}

/** Turning offers on records a fresh consent under the current notice; turning them off marks the old one withdrawn. */
async function setOffers(tx: Tx, tenantId: string, membershipId: string, on: boolean, actor: string, walletId?: string) {
  const [m] = await tx.select({ id: memberships.id }).from(memberships)
    .where(and(eq(memberships.tenantId, tenantId), eq(memberships.id, membershipId), isNull(memberships.removedAt), walletId ? eq(memberships.walletId, walletId) : undefined));
  if (!m) throw new AppError("card_missing", "Card not found.");
  const mine = and(eq(consents.tenantId, tenantId), eq(consents.membershipId, membershipId), eq(consents.kind, "marketing"), isNull(consents.withdrawnAt));
  const [open] = await tx.select({ id: consents.id }).from(consents).where(mine);
  if (on === !!open) return;
  if (on) await tx.insert(consents).values({ tenantId, membershipId, kind: "marketing", noticeVersion: PRIVACY_NOTICE_VERSION });
  else await tx.update(consents).set({ withdrawnAt: new Date() }).where(mine);
  await audit(tx, tenantId, actor, on ? "customer.offers_on" : "customer.offers_off", { membershipId });
}

export const removeCustomer = (o: Who, membershipId: string, reason: string) =>
  withTenant(o.tenantId, (tx) => removeMember(tx, o.tenantId, membershipId, `owner:${o.userId}`, z.string().trim().min(3).max(200).parse(reason)));
export const setCustomerOffers = (o: Who, membershipId: string, on: boolean) =>
  withTenant(o.tenantId, (tx) => setOffers(tx, o.tenantId, membershipId, on, `owner:${o.userId}`));

/** Which shop a card on this phone belongs to. The write itself checks the phone again. */
async function shopOfMyCard(walletId: string, membershipId: string) {
  const [m] = await withWallet(walletId, (tx) => tx.select({ tenantId: memberships.tenantId }).from(memberships).where(eq(memberships.id, membershipId)));
  if (!m) throw new AppError("card_missing", "Card not found.");
  return m.tenantId;
}
export async function removeMyCard(walletId: string, membershipId: string) {
  const tenantId = await shopOfMyCard(walletId, membershipId);
  await withTenant(tenantId, (tx) => removeMember(tx, tenantId, membershipId, "customer", "Customer removed the card", walletId));
}
export async function setMyOffers(walletId: string, membershipId: string, on: boolean) {
  const tenantId = await shopOfMyCard(walletId, membershipId);
  await withTenant(tenantId, (tx) => setOffers(tx, tenantId, membershipId, on, "customer", walletId));
}

/**
 * The daily clean-up. Cards with no visit or reward for `years` are removed as above.
 * Also drops expired phone sign-ins and old rate-limit counters, which hold hashed addresses.
 */
export async function anonymiseInactive(now = new Date(), years = legal.retentionYears, batch = 1000) {
  const db = await systemDb();
  const cutoff = new Date(now);
  cutoff.setFullYear(cutoff.getFullYear() - years);
  const lastSeen = sql`coalesce((select max(e.created_at) from ${ledgerEntries} e where e.tenant_id = ${memberships.tenantId} and e.membership_id = ${memberships.id}), ${memberships.createdAt})`;
  const stale = await db.select({ id: memberships.id, tenantId: memberships.tenantId }).from(memberships)
    .where(and(isNull(memberships.removedAt), sql`${lastSeen} < ${cutoff.toISOString()}::timestamptz`)).limit(batch);
  for (const m of stale) await withTenant(m.tenantId, (tx) => removeMember(tx, m.tenantId, m.id, "system:retention", `No visit for ${years} years`));
  const sessions = await db.delete(walletSessions).where(lt(walletSessions.expiresAt, now)).returning({ id: walletSessions.walletId });
  const counters = await db.delete(rateLimits).where(sql`${rateLimits.windowStart} < ${new Date(now.getTime() - 86_400_000).toISOString()}::timestamptz`).returning({ key: rateLimits.key });
  return { removed: stale.length, sessions: sessions.length, counters: counters.length };
}
