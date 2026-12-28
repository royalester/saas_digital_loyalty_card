import { Field } from "@/app/dashboard/ui";
import { Badge } from "@/components/ui/empty";
import { getLang, getT } from "@/i18n/server";
import { dicts } from "@/i18n";
import { peso } from "@/lib/numbers";
import type { Catalogue } from "@/modules/features/admin";
import { featureText } from "@/modules/features/service";
import { previewFeature, saveFeature } from "../../actions";
import { ReviewedForm } from "./reviewed-form";

const check = "flex min-h-12 items-start gap-3 py-2";
const Check = ({ name, label, hint, on }: { name: string; label: string; hint: string; on: boolean }) => (
  <label className={check}><input type="checkbox" name={name} defaultChecked={on} className="mt-0.5 size-6 flex-none accent-[#15171c]" /><span><b>{label}</b><br /><span className="text-[15px] text-[#4b4f59]">{hint}</span></span></label>
);

export async function FeaturesPanel({ data }: { data: Catalogue }) {
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const g = t.features.admin;
  return (
    <section className="grid gap-4"><h2 className="text-2xl font-extrabold">{g.featuresTitle}</h2><p>{g.featuresText}</p>
      <ul className="grid gap-4">{data.features.map((f) => {
        const { name, text } = featureText(t, lang, f.key, f.copy);
        const price = (f.priceCentavos / 100).toString();
        return (
          <li key={f.key} className="border-2 border-[#15171c] p-4" data-testid={`feature-${f.key}`}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h3 className="text-xl font-extrabold">{name}</h3><Badge tone={f.enabled ? "green" : "red"}>{f.enabled ? g.on : g.off}</Badge></div>
            <p>{text}</p>
            <p className="mt-1 text-[15px] text-[#4b4f59]">{[f.sellable ? g.addonPrice(peso(f.priceCentavos)) : g.notAddon, g.counts(f.on, f.using), f.buying > 0 && g.buying(f.buying), f.interested > 0 && g.interested(f.interested)].filter(Boolean).join(" · ")}</p>
            <details><summary aria-label={`${g.edit}: ${name}`} className="min-h-12 cursor-pointer content-center font-bold underline">{g.edit}</summary>
              <div className="mt-2 max-w-xl"><ReviewedForm preview={previewFeature.bind(null, f.key)} save={saveFeature.bind(null, f.key)} submit={g.save}>
                <div><Check name="enabled" label={g.enabled} hint={g.enabledHint} on={f.enabled} /><Check name="sellable" label={g.sellable} hint={g.sellableHint} on={f.sellable} /></div>
                <Field label={g.price} name="price" inputMode="decimal" defaultValue={price} maxLength={12} />
                <fieldset className="grid gap-3 border-t-2 pt-3"><legend className="pr-2 font-bold">{g.wording}</legend><p className="text-[15px]">{g.wordingHint}</p>
                  <Field label={g.nameEn} name="nameEn" defaultValue={f.copy.en?.name} placeholder={dicts.en.features.items[f.key].name} maxLength={40} />
                  <Field label={g.textEn} name="textEn" defaultValue={f.copy.en?.text} placeholder={dicts.en.features.items[f.key].text} maxLength={160} />
                  <Field label={g.nameFil} name="nameFil" defaultValue={f.copy.fil?.name} placeholder={dicts.fil.features.items[f.key].name} maxLength={40} />
                  <Field label={g.textFil} name="textFil" defaultValue={f.copy.fil?.text} placeholder={dicts.fil.features.items[f.key].text} maxLength={160} /></fieldset>
              </ReviewedForm></div>
            </details>
          </li>);
      })}</ul>
      <p className="text-[15px] text-[#4b4f59]">{g.alwaysOn}</p>
    </section>
  );
}
