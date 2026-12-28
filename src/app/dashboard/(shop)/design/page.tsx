import { Locked } from "@/components/features/locked";
import { isHidden, isOn } from "@/config/features";
import { shopAccess } from "@/modules/billing/entitlements";
import { baseTheme, currentLook } from "@/themes/ids";
import { eq } from "drizzle-orm";
import { tenants } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { PageHead } from "@/components/ui/shell";
import { getT } from "@/i18n/server";
import { requireOwner } from "@/lib/owner-session";
import { getActiveProgram, listRewards } from "@/modules/programs/queries";
import { sampleView } from "@/themes/view";
import { DesignForm } from "./design-form";

export default async function Design() {
  const { tenantId } = await requireOwner();
  const { view, access, only, kept } = await withTenant(tenantId, async (tx) => {
    const [shop] = await tx.select().from(tenants).where(eq(tenants.id, tenantId));
    const all = await shopAccess(tx, tenantId), access = all.designs, base = baseTheme(shop!.shopType);
    const { config } = await getActiveProgram(tx, tenantId);
    const view = sampleView(currentLook(shop!, isOn(access)), config, await listRewards(tx, tenantId), config.along && isOn(all.along));
    return { view, access, only: isOn(access) ? undefined : base, kept: shop!.themeId !== base || !!shop!.themeOptions.photoUrl };
  });
  const g = (await getT()).owner.design;
  return <div className="grid gap-7"><PageHead title={g.title} text={g.text} /><DesignForm view={view} only={only} locked={isOn(access) || isHidden(access) ? null : <Locked tenantId={tenantId} feature="designs" kept={kept} />} key={only ?? "all"} /></div>;
}
