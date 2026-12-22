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
  const view = await withTenant(tenantId, async (tx) => {
    const [shop] = await tx.select().from(tenants).where(eq(tenants.id, tenantId));
    return sampleView(shop!, (await getActiveProgram(tx, tenantId)).config, await listRewards(tx, tenantId));
  });
  const g = (await getT()).owner.design;
  return <div className="grid gap-7"><PageHead title={g.title} text={g.text} /><DesignForm view={view} /></div>;
}
