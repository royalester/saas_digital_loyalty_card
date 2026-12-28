import { notFound } from "next/navigation";
import { Locked } from "@/components/features/locked";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { outline } from "@/components/ui/styles";
import { isHidden } from "@/config/features";
import { hasInfo } from "@/config/shop-info";
import { getT } from "@/i18n/server";
import { requireOwner } from "@/lib/owner-session";
import { accessFor } from "@/modules/features/service";
import { ownInfo } from "@/modules/tenants/info";
import { DetailsForm } from "./details-form";

export default async function Details() {
  const { tenantId, shop } = await requireOwner();
  const [t, { details: access }, info] = await Promise.all([getT(), accessFor(tenantId), ownInfo(tenantId)]);
  if (isHidden(access)) notFound();
  const k = t.shop.details;
  if (access === "locked") return <div className="grid gap-7"><PageHead title={k.title} text={k.text} /><Locked tenantId={tenantId} feature="details" kept={hasInfo(info)} /></div>;
  return (
    <div className="grid gap-7">
      <PageHead title={k.title} text={k.text} action={<a className={outline} href={`/s/${shop.slug}`} target="_blank"><Icon name="qr" />{k.see}</a>} />
      <DetailsForm info={info} />
    </div>
  );
}
