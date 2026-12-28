"use client";
import { useState, type ReactNode } from "react";
import { useT } from "@/i18n/client";
import { Qr } from "@/components/qr";
import { Themed } from "@/components/themed";
import { readableAccent } from "@/lib/color";
import { getTheme, themes } from "@/themes/registry";
import type { CardView } from "@/themes/view";
import { saveDesign } from "../../actions";
import { outline } from "../../styles";
import { ActionForm, Field } from "../../ui";
import { ImagePicker } from "./image-picker";

/** `only` is the one design a plan without the designs feature gets; `locked` explains how to get the rest. */
export function DesignForm({ view, only, locked }: { view: CardView; only?: string; locked?: ReactNode }) {
  const g = useT().owner.design;
  const [name, setName] = useState(view.shop.name);
  const [themeId, setTheme] = useState(getTheme(view.shop.themeId).id);
  const [accent, setAccent] = useState(view.shop.accent);
  const [logoUrl, setLogo] = useState(view.shop.logoUrl);
  const [photoUrl, setPhoto] = useState(view.shop.photoUrl);
  const theme = getTheme(themeId);
  const color = (accent ?? theme.defaultAccent).toLowerCase();
  const shop = { ...view.shop, name: name.trim() || "Shop", themeId, accent, logoUrl, photoUrl };
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_390px]">
      <div className="grid gap-10">
      <ActionForm action={saveDesign} submit={g.save}>
        <fieldset className="grid gap-2"><legend className="mb-1 font-bold">{g.design}</legend>
          {Object.values(themes).filter((x) => !only || x.id === only).map((t) => (
            <label key={t.id} className={`flex cursor-pointer gap-3 border-2 p-3 ${themeId === t.id ? "border-[#15171c] bg-[#ffd52e]" : "border-[#b9bcc4]"}`}>
              <input type="radio" name="themeId" value={t.id} checked={themeId === t.id} onChange={() => setTheme(t.id)} className="size-5 accent-[#15171c]" /><span><b>{t.label}</b><br />{g.about[t.id]}</span>
            </label>))}
        </fieldset>
        <Field label={g.name} name="name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={40} required />
        <div>
          <label className="block font-bold">{g.colour}<input type="color" value={color} onChange={(e) => setAccent(e.target.value)} className="mt-1 block h-14 w-28 cursor-pointer border-2 border-[#15171c]" /></label>
          {accent && <><input type="hidden" name="accent" value={accent} /><button type="button" className={outline + " mt-2"} onClick={() => setAccent(undefined)}>{g.ownColour}</button></>}
          {readableAccent(color, color) !== color && <p className="mt-2">{g.light}</p>}
        </div>
      </ActionForm>
      <section className="grid gap-6"><h2 className="text-xl font-bold">{g.images}</h2>
        <p>{g.imagesText}</p>
        <ImagePicker kind="logo" label={g.logo} url={logoUrl} onChange={setLogo} hint={g.logoHint} />
        {!only && <ImagePicker kind="photo" label={g.photo} url={photoUrl} onChange={setPhoto} hint={g.photoHint(themeId === "linya")} />}
      </section>
      {locked}
      </div>
      <div><h2 className="mb-2 font-bold">{g.preview}</h2>
        <div className="preview"><Themed as="div" themeId={themeId} accent={accent}><theme.Card view={{ ...view, shop }} added={0} qr={<Qr value="sample-card-code-not-a-real-customer-0000000001" label={g.sampleQr} />} /></Themed></div></div>
    </div>
  );
}
