import { ActionForm, Field, Select } from "@/app/dashboard/ui";
import { Badge } from "@/components/ui/empty";
import { isOn } from "@/config/features";
import { dates, getLang, getT } from "@/i18n/server";
import { shopFeatures } from "@/modules/features/admin";
import { featureText } from "@/modules/features/service";
import { setOverride } from "../../../actions";

/** Give or take away one feature for one shop, whatever its plan says. */
export async function FeaturesTab({ tenantId }: { tenantId: string }) {
  const [t, lang, d, rows] = await Promise.all([getT(), getLang(), dates(), shopFeatures(tenantId)]);
  const g = t.features.admin;
  return (
    <section className="grid max-w-2xl gap-3"><h2 className="text-xl font-extrabold">{g.shopTitle}</h2><p>{g.shopText}</p>
      <ul className="divide-y-2 border-y-2">{rows.map((f) => {
        const o = f.override;
        // Shown as the same Manila day the admin picked.
        const day = o?.endsAt ? new Date(o.endsAt.getTime() + 8 * 3_600_000).toISOString().slice(0, 10) : "";
        return (
          <li key={f.key} className="py-3" data-testid={`shop-feature-${f.key}`}>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="text-lg">{featureText(t, lang, f.key, f.copy).name}</b><Badge tone={isOn(f.access) ? "green" : "dark"}>{g.access[f.access]}</Badge></p>
            {o && <p className="text-[15px] text-[#4b4f59]">{o.endsAt && `${g.until(d.day.format(o.endsAt))} · `}{o.reason}</p>}
            <details><summary className="min-h-12 cursor-pointer content-center font-bold underline">{g.change}</summary>
              <div className="mt-2 max-w-md pb-3"><ActionForm action={setOverride.bind(null, tenantId, f.key)} submit={g.saveOverride}>
                <Select label={g.mode} name="mode" defaultValue={o ? (o.allowed ? "on" : "off") : "plan"} key={o ? String(o.allowed) : "plan"}>
                  {(["plan", "on", "off"] as const).map((m) => <option key={m} value={m}>{g.modes[m]}</option>)}</Select>
                <Field label={g.lastDay} name="endsOn" type="date" defaultValue={day} hint={g.lastDayHint} />
                <Field label={g.reason} name="reason" required minLength={3} maxLength={200} />
              </ActionForm></div>
            </details>
          </li>);
      })}</ul>
    </section>
  );
}
