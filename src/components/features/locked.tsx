import Link from "next/link";
import { Badge } from "@/components/ui/empty";
import { Icon } from "@/components/ui/icon";
import { solid } from "@/components/ui/styles";
import type { FeatureKey } from "@/config/features";
import { getLang, getT } from "@/i18n/server";
import { peso } from "@/lib/numbers";
import { featureText, lockedOffer } from "@/modules/features/service";
import { InterestButton } from "./interest";

/** Shown in place of a feature the shop's plan leaves out: what it does, what it costs, and how to get it. */
export async function Locked({ tenantId, feature, kept }: { tenantId: string; feature: FeatureKey; kept?: boolean }) {
  const [t, lang, o] = await Promise.all([getT(), getLang(), lockedOffer(tenantId, feature)]);
  const g = t.features.owner;
  const { name, text } = featureText(t, lang, feature, o.copy);
  return (
    <section aria-label={name} className="grid justify-items-start gap-2 border-2 border-[#15171c] bg-[#f1f2f4] p-5" data-testid={`locked-${feature}`}>
      <Badge tone="yellow"><Icon name="lock" className="mr-1 size-4" />{g.locked}</Badge>
      <p className="text-xl font-extrabold">{name}</p>
      <p className="max-w-prose">{text}</p>
      {o.plan && <p className="font-bold">{g.inPlan(o.plan.name, peso(o.plan.centavos))}</p>}
      {o.addon !== null && <p className={o.plan ? "" : "font-bold"}>{(o.plan ? g.asAddon : g.onlyAddon)(peso(o.addon))}</p>}
      {!o.plan && o.addon === null && <p>{g.notSold}</p>}
      {kept && <p>{g.kept}</p>}
      <div className="mt-1 flex flex-wrap items-center gap-2">
        {(o.plan || o.addon !== null) && <Link href="/dashboard/billing" className={solid}>{g.see}</Link>}
        <InterestButton feature={feature} asked={o.asked} />
      </div>
    </section>
  );
}
