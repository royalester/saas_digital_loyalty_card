import { and, desc, eq, isNull } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { balances, ledgerEntries, memberships, tenants } from "@/db/schema";
import { hasFeature } from "@/modules/billing/entitlements";
import { currentLook } from "@/themes/ids";
import { getActiveProgram, listRewards } from "@/modules/programs/queries";
import { currentTier } from "./service";

/** Everything a card screen shows. Works for both the wallet role and the shop role. */
export async function getCard(tx: Tx, membershipId: string) {
  const [row] = await tx
    .select({ id: memberships.id, name: memberships.name, phone: memberships.phone, balance: balances.units, shop: tenants })
    .from(memberships)
    .innerJoin(balances, eq(balances.membershipId, memberships.id))
    .innerJoin(tenants, eq(tenants.id, memberships.tenantId))
    .where(and(eq(memberships.id, membershipId), isNull(memberships.removedAt)));
  if (!row) return null;
  const t = row.shop.id;
  const { config } = await getActiveProgram(tx, t);
  const rewards = await listRewards(tx, t);
  const tier = await currentTier(tx, t, membershipId);
  const history = await tx.select().from(ledgerEntries)
    .where(and(eq(ledgerEntries.tenantId, t), eq(ledgerEntries.membershipId, membershipId)))
    .orderBy(desc(ledgerEntries.createdAt)).limit(20);
  return { ...row, shop: currentLook(row.shop, await hasFeature(tx, t, "designs")), config, rewards, tier, history };
}
export type Card = NonNullable<Awaited<ReturnType<typeof getCard>>>;
