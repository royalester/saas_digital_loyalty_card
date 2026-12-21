"use client";
import { useState } from "react";
import { fromMilli } from "@/lib/numbers";
import type { ProgramConfig, ProgramType } from "@/modules/programs/schema";
import { saveProgram } from "../../actions";
import { ActionForm, Field } from "../../ui";

const options: [ProgramType, string, string][] = [
  ["visit_stamp", "Stamps per visit", "Good for cafes and barbershops"],
  ["quantity_stamp", "Stamps per quantity", "Good for laundry, milk tea and car wash"],
  ["spend_points", "Points per peso", "Good for salons and stores"],
];
export function ProgramForm({ config: c }: { config: ProgramConfig }) {
  const [type, setType] = useState(c.type);
  const q = c.type === "quantity_stamp" ? c : null;
  const s = c.type === "spend_points" ? c : null;
  return (
    <ActionForm action={saveProgram} submit="Save">
      <fieldset className="grid gap-2"><legend className="mb-1 font-bold">Type</legend>
        {options.map(([v, label, hint]) => (
          <label key={v} className={`flex cursor-pointer gap-3 border-2 p-3 ${type === v ? "border-[#15171c] bg-[#ffd52e]" : "border-[#b9bcc4]"}`}>
            <input type="radio" name="type" value={v} checked={type === v} onChange={() => setType(v)} className="size-5 accent-[#15171c]" /><span><b>{label}</b><br />{hint}</span>
          </label>))}
      </fieldset>
      {(c.type === "spend_points") !== (type === "spend_points") && <p role="status" className="border-2 border-[#a30f1d] p-3"><b>Check your rewards after saving.</b> Customers keep their current number, so 50 points would become 50 stamps, or the other way round.</p>}
      {type === "visit_stamp" && <Field label="Stamps per visit" name="stampsPerVisit" inputMode="numeric" defaultValue={c.type === "visit_stamp" ? c.stampsPerVisit : 1} required />}
      {type === "quantity_stamp" && (<>
        <Field label="What do you count?" name="unitLabel" defaultValue={q?.unitLabel} placeholder="kg, cup, load" maxLength={20} required />
        <Field label="How many for 1 stamp?" name="perStamp" inputMode="decimal" defaultValue={q ? fromMilli(q.milliPerStamp) : "1"} required />
        <Field label="Ask a manager above" name="maxQuantity" inputMode="decimal" defaultValue={q ? fromMilli(q.maxMilli) : "50"} required hint="In one visit. Protects against typing mistakes." />
      </>)}
      {type === "spend_points" && (<>
        <Field label="Pesos for 1 point" name="pesoPerPoint" inputMode="decimal" defaultValue={s ? s.centavosPerPoint / 100 : 50} required />
        <Field label="Ask a manager above (₱)" name="maxPeso" inputMode="decimal" defaultValue={s ? s.maxCentavos / 100 : 20000} required hint="In one visit. Protects against typing mistakes." />
      </>)}
      <Field label="Minutes between visits" name="minMinutesBetween" inputMode="numeric" defaultValue={c.minMinutesBetween} required hint="A manager must approve anything sooner. 0 means no limit." />
      <Field label="Days until they expire (optional)" name="expiryDays" inputMode="numeric" defaultValue={c.expiryDays ?? ""} hint="Leave empty if they never expire. Applies to new visits only." />
    </ActionForm>
  );
}
