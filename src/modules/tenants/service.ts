import { eq } from "drizzle-orm";
import { z } from "zod";
import { shopTemplates, shopTypes } from "@/config/shop-templates";
import { systemDb } from "@/db/client";
import { branches, programs, programVersions, rewards, subscriptions, tenants, tenantUsers, tiers } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { TRIAL_DAYS } from "@/config/plan-rules";
import { withTenant } from "@/db/with-tenant";
import { hasFeature } from "@/modules/billing/entitlements";
import { currentLook } from "@/themes/ids";

export const createShopInput = z.object({
  name: z.string().trim().min(2).max(40),
  shopType: z.enum(shopTypes),
  ownerUserId: z.uuid(),
});

export const slugify = (s: string) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-|-$/g, "") || "shop";

/** New shop with its template, first branch and a Pro trial: all or nothing. */
export async function createShop(input: z.input<typeof createShopInput>) {
  const { name, shopType, ownerUserId } = createShopInput.parse(input);
  const t = shopTemplates[shopType];
  const db = await systemDb();
  return db.transaction(async (tx) => {
    const base = slugify(name);
    let shop: typeof tenants.$inferSelect | undefined;
    for (const slug of [base, `${base}-${crypto.randomUUID().slice(0, 4)}`]) {
      [shop] = await tx.insert(tenants).values({ name, slug, shopType, themeId: t.theme }).onConflictDoNothing().returning();
      if (shop) break;
    }
    if (!shop) throw new AppError("slug_taken", "Please try a slightly different shop name.");
    const tenantId = shop.id;
    const [branch] = await tx.insert(branches).values({ tenantId, name: "Main branch" }).returning();
    const [program] = await tx.insert(programs).values({ tenantId, type: t.program.type }).returning();
    await tx.insert(tenantUsers).values({ tenantId, userId: ownerUserId, role: "owner" });
    await tx.insert(programVersions).values({ tenantId, programId: program!.id, version: 1, config: t.program });
    await tx.insert(rewards).values(t.rewards.map((r) => ({ ...r, tenantId })));
    if (t.tiers) await tx.insert(tiers).values(t.tiers.map((x) => ({ ...x, tenantId })));
    await tx.insert(subscriptions).values({ tenantId, planId: "pro", isTrial: true, endsAt: new Date(Date.now() + TRIAL_DAYS * 86_400_000) });
    return { shop, branch: branch! };
  });
}

/** Public details behind a shop's QR code. */
export async function findShop(slug: string) {
  const db = await systemDb();
  const [shop] = await db.select().from(tenants).where(eq(tenants.slug, slug));
  return shop ?? null;
}
/** The same shop as customers see it: its design follows its plan. Use this for anything that draws the shop. */
export async function findShopLook(slug: string) {
  const shop = await findShop(slug);
  return shop && currentLook(shop, await withTenant(shop.id, (tx) => hasFeature(tx, shop.id, "designs")));
}
