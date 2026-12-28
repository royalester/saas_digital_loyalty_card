import { Field } from "@/app/dashboard/ui";
import { ConfirmButton } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/empty";
import { getLang, getT } from "@/i18n/server";
import { peso } from "@/lib/numbers";
import type { Catalogue } from "@/modules/features/admin";
import { featureText } from "@/modules/features/service";
import { previewPlan, savePlan, setPlanActive } from "../../actions";
import { ReviewedForm } from "./reviewed-form";

export async function PlansPanel({ data }: { data: Catalogue }) {
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const g = t.features.admin, o = t.features.owner;
  const names = new Map(data.features.map((f) => [f.key, featureText(t, lang, f.key, f.copy).name]));
  const form = (p?: Catalogue["plans"][number]) => (
    <ReviewedForm preview={previewPlan.bind(null, p?.id ?? null)} save={savePlan.bind(null, p?.id ?? null)} submit={p ? g.savePlan : g.createPlan} clear={!p}>
      <Field label={g.planName} name="name" defaultValue={p?.name} readOnly={p?.fixed} required minLength={2} maxLength={20} hint={p?.fixed ? g.nameFixed : undefined} />
      {p?.id !== "free" && <Field label={g.planPrice} name="price" inputMode="decimal" defaultValue={p && String(p.priceCentavos / 100)} required maxLength={12} />}
      <Field label={g.maxCustomers} name="maxMembers" inputMode="numeric" defaultValue={p?.maxMembers ?? ""} maxLength={7} hint={g.noLimit} />
      <Field label={g.maxStaff} name="maxStaff" inputMode="numeric" defaultValue={p?.maxStaff ?? ""} maxLength={7} hint={g.noLimit} />
      <fieldset><legend className="font-bold">{g.includes}</legend>
        {data.features.map((f) => (
          <label key={f.key} className="flex min-h-12 items-center gap-3"><input type="checkbox" name="features" value={f.key} defaultChecked={p?.features.includes(f.key)} className="size-6 flex-none accent-[#15171c]" /><span>{names.get(f.key)}{!f.enabled && ` (${g.off})`}</span></label>))}
      </fieldset>
    </ReviewedForm>
  );
  return (
    <section className="grid gap-4"><h2 className="text-2xl font-extrabold">{g.plansTitle}</h2><p>{g.plansText}</p>
      <p className="bg-[#ffd52e] p-4">{g.priceNote}</p>
      <ul className="grid gap-4">{data.plans.map((p) => (
        <li key={p.id} className="border-2 border-[#15171c] p-4" data-testid={`plan-${p.id}`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h3 className="text-xl font-extrabold">{p.name}</h3><span className="text-lg">{p.priceCentavos ? g.perMonth(peso(p.priceCentavos)) : g.free}</span>{!p.active && <Badge>{g.retired}</Badge>}</div>
          <p>{[o.customers(p.maxMembers), o.staff(p.maxStaff), ...p.features.map((k) => names.get(k))].join(" · ")}</p>
          <p className="text-[15px] text-[#4b4f59]">{g.onPlan(p.shops)}</p>
          <details><summary aria-label={`${g.edit}: ${p.name}`} className="min-h-12 cursor-pointer content-center font-bold underline">{g.edit}</summary><div className="mt-2 max-w-xl">{form(p)}</div></details>
          {!p.fixed && (p.active
            ? <ConfirmButton label={g.retire} title={g.retireTitle(p.name)} text={g.retireText} confirm={g.retire} action={setPlanActive.bind(null, p.id, false)} />
            : <ConfirmButton tone="normal" label={g.restore} title={g.restoreTitle(p.name)} text={g.restoreText} confirm={g.restore} action={setPlanActive.bind(null, p.id, true)} />)}
        </li>))}</ul>
      <details className="border-2 border-dashed border-[#b9bcc4] p-4"><summary className="min-h-12 cursor-pointer content-center text-lg font-bold">{g.newPlan}</summary><div className="mt-2 max-w-xl">{form()}</div></details>
    </section>
  );
}
