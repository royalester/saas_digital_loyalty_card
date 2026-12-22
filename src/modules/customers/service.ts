import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { systemDb } from "@/db/client";
import { balances, consents, memberships, recoveryTokens, wallets, walletSessions, tenants } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { normalizePhone } from "@/lib/phone";
import { hashSecret, newSecret } from "@/lib/tokens";
import { audit } from "@/modules/audit/service";
import { assertCanAddMember } from "@/modules/billing/entitlements";
import { requireStaff, type Actor } from "@/modules/staff/service";

export const PRIVACY_NOTICE_VERSION = "2026-12";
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
