import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { consents, memberships, tenants } from "@/db/schema";
import { withWallet } from "@/db/with-tenant";
import { localPhone } from "@/lib/phone";
import { currentWallet } from "@/lib/session";
import { signCard } from "@/lib/tokens";
import { cardExtras } from "@/modules/tenants/info";
import { getCard } from "@/modules/loyalty/queries";
import { myReview } from "@/modules/reviews/service";
import { toCardView } from "@/themes/view";

/** Returns null unless this phone holds the card. */
export async function loadCard(id: string) {
  const wallet = await currentWallet();
  if (!wallet || !z.uuid().safeParse(id).success) return null;
  const card = await withWallet(wallet, (tx) => getCard(tx, id));
  return card && { view: toCardView(card), token: signCard(card.shop.id, card.id) };
}

/** What the shop holds about the customer, shown on their own card. Null unless this phone holds the card. */
export async function loadPrivacy(id: string) {
  const wallet = await currentWallet();
  if (!wallet || !z.uuid().safeParse(id).success) return null;
  return withWallet(wallet, async (tx) => {
    const [m] = await tx.select({ name: memberships.name, phone: memberships.phone, shop: tenants.name, slug: tenants.slug })
      .from(memberships).innerJoin(tenants, eq(tenants.id, memberships.tenantId)).where(eq(memberships.id, id));
    if (!m) return null;
    const [offer] = await tx.select({ id: consents.id }).from(consents).where(and(eq(consents.membershipId, id), eq(consents.kind, "marketing"), isNull(consents.withdrawnAt)));
    return { ...m, phone: localPhone(m.phone), offers: !!offer };
  });
}

/** Whether this card can be reviewed yet, and the review if there is one. */
export async function loadReview(id: string) {
  const wallet = await currentWallet();
  if (!wallet || !z.uuid().safeParse(id).success) return null;
  return myReview(wallet, id).catch(() => null);
}

/** The shop's details, and a friendly note when the customer has been away. */
export async function loadExtras(id: string) {
  const wallet = await currentWallet();
  if (!wallet || !z.uuid().safeParse(id).success) return null;
  return withWallet(wallet, (tx) => cardExtras(tx, id));
}
