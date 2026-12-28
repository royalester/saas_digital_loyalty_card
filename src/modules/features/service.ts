import { and, eq } from "drizzle-orm";
import type { FeatureKey } from "@/config/features";
import type { Dict, Lang } from "@/i18n";
import { featureInterest } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { priceList } from "@/modules/billing/service";
import { shopAccess } from "@/modules/billing/entitlements";
import type { FeatureCopy } from "@/config/features";

type Owner = { tenantId: string; userId: string };
export const accessFor = (tenantId: string) => withTenant(tenantId, (tx) => shopAccess(tx, tenantId));

/** The admin's wording if there is one, otherwise the built-in text in the reader's language. */
export function featureText(t: Dict, lang: Lang, key: FeatureKey, copy: FeatureCopy | undefined) {
  const own = copy?.[lang], built = t.features.items[key];
  return { name: own?.name || built.name, text: own?.text || built.text };
}

/** What a locked page tells the owner: the cheapest plan with this feature, the add-on price, and whether they've asked for it. */
export const lockedOffer = (tenantId: string, key: FeatureKey) => withTenant(tenantId, async (tx) => {
  const list = await priceList(tx);
  const plan = list.plans.filter((p) => p.active && p.priceCentavos > 0 && p.features.includes(key)).sort((a, b) => a.priceCentavos - b.priceCentavos)[0];
  const feature = list.features.find((f) => f.key === key);
  const [asked] = await tx.select({ key: featureInterest.featureKey }).from(featureInterest).where(and(eq(featureInterest.tenantId, tenantId), eq(featureInterest.featureKey, key)));
  return { copy: feature?.copy, plan: plan ? { name: plan.name, centavos: plan.priceCentavos } : null, addon: feature?.sellable ? feature.priceCentavos : null, asked: !!asked };
});

/** Counted once per shop, only while the feature is really locked, so the number means demand. */
export const saveInterest = (o: Owner, key: FeatureKey) => withTenant(o.tenantId, async (tx) => {
  if ((await shopAccess(tx, o.tenantId))[key] !== "locked") throw new AppError("input", "Please refresh the page.");
  await tx.insert(featureInterest).values({ tenantId: o.tenantId, featureKey: key }).onConflictDoNothing();
});
