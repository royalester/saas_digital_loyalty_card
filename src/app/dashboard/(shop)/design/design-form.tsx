"use client";
import { useState } from "react";
import { Qr } from "@/components/qr";
import { Themed } from "@/components/themed";
import { readableAccent } from "@/lib/color";
import { getTheme, themes } from "@/themes/registry";
import type { CardView } from "@/themes/view";
import { saveDesign } from "../../actions";
import { outline } from "../../styles";
import { ActionForm, Field } from "../../ui";
import { ImagePicker } from "./image-picker";

const about: Record<string, string> = { karatula: "Painted shop signs. Loud and local.", resibo: "A claim stub with every visit listed.", linya: "One big number. Quiet and premium." };
export function DesignForm({ view }: { view: CardView }) {
  const [name, setName] = useState(view.shop.name);
  const [themeId, setTheme] = useState(getTheme(view.shop.themeId).id);
  const [accent, setAccent] = useState(view.shop.accent);
  const [logoUrl, setLogo] = useState(view.shop.logoUrl);
  const [photoUrl, setPhoto] = useState(view.shop.photoUrl);
  const theme = getTheme(themeId);
  const color = (accent ?? theme.defaultAccent).toLowerCase();
  const shop = { ...view.shop, name: name.trim() || "Shop", themeId, accent, logoUrl, photoUrl };
  return (
    <div className="grid items-start gap-10 md:grid-cols-[1fr_390px]">
      <div className="grid gap-10">
      <ActionForm action={saveDesign} submit="Save design">
        <fieldset className="grid gap-2"><legend className="mb-1 font-bold">Card design</legend>
          {Object.values(themes).map((t) => (
            <label key={t.id} className={`flex cursor-pointer gap-3 border-2 p-3 ${themeId === t.id ? "border-[#15171c] bg-[#ffd52e]" : "border-[#b9bcc4]"}`}>
              <input type="radio" name="themeId" value={t.id} checked={themeId === t.id} onChange={() => setTheme(t.id)} className="size-5 accent-[#15171c]" /><span><b>{t.label}</b><br />{about[t.id]}</span>
            </label>))}
        </fieldset>
        <Field label="Shop name on the card" name="name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={40} required />
        <div>
          <label className="block font-bold">Main colour<input type="color" value={color} onChange={(e) => setAccent(e.target.value)} className="mt-1 block h-14 w-28 cursor-pointer border-2 border-[#15171c]" /></label>
          {accent && <><input type="hidden" name="accent" value={accent} /><button type="button" className={outline + " mt-2"} onClick={() => setAccent(undefined)}>Use the design&apos;s own colour</button></>}
          {readableAccent(color, color) !== color && <p className="mt-2">This colour is a bit light, so we darken it to keep the text readable.</p>}
        </div>
      </ActionForm>
      <section className="grid gap-6"><h2 className="text-xl font-bold">Logo and photo</h2>
        <p>Saved as soon as you choose them. JPG, PNG or WebP.</p>
        <ImagePicker kind="logo" label="Logo" url={logoUrl} onChange={setLogo} hint="Shown on every design. A square logo on a white or see-through background looks best." />
        <ImagePicker kind="photo" label="Shop photo" url={photoUrl} onChange={setPhoto} hint={`Shown at the top of the Linya design${themeId === "linya" ? "" : ". Pick Linya above to see it"}. A wide photo of your shop, drinks or work.`} />
      </section>
      </div>
      <div><h2 className="mb-2 font-bold">Preview with sample numbers</h2>
        <div className="preview"><Themed as="div" themeId={themeId} accent={accent}><theme.Card view={{ ...view, shop }} added={0} qr={<Qr value="sample-card-code-not-a-real-customer-0000000001" label="Sample QR code" />} /></Themed></div></div>
    </div>
  );
}
