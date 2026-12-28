"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { fromMilli } from "@/lib/numbers";
import type { ProgramConfig, ProgramType } from "@/modules/programs/schema";
import { saveProgram } from "../../actions";
import { ActionForm, Field } from "../../ui";

const types: ProgramType[] = ["visit_stamp", "quantity_stamp", "spend_points"];
export function ProgramForm({ config: c, along }: { config: ProgramConfig; along: boolean }) {
  const r = useT().owner.rewards;
  const [type, setType] = useState(c.type);
  const q = c.type === "quantity_stamp" ? c : null;
  const [stops, setStops] = useState(c.along);
  const s = c.type === "spend_points" ? c : null;
  return (
    <ActionForm action={saveProgram} submit={r.save}>
      <fieldset className="grid gap-2"><legend className="mb-1 font-bold">{r.type}</legend>
        {types.map((v) => (
          <label key={v} className={`flex min-h-12 cursor-pointer gap-3 border-2 p-3 ${type === v ? "border-[#15171c] bg-[#ffd52e]" : "border-[#b9bcc4]"}`}>
            <input type="radio" name="type" value={v} checked={type === v} onChange={() => setType(v)} className="size-5 accent-[#15171c]" /><span><b>{r.types[v][0]}</b><br />{r.types[v][1]}</span>
          </label>))}
      </fieldset>
      {(c.type === "spend_points") !== (type === "spend_points") && <p role="status" className="border-2 border-[#a30f1d] p-3"><b>{r.switchWarn}</b> {r.switchWarnText}</p>}
      {type === "visit_stamp" && <Field label={r.perVisit} name="stampsPerVisit" inputMode="numeric" defaultValue={c.type === "visit_stamp" ? c.stampsPerVisit : 1} required />}
      {type === "quantity_stamp" && (<>
        <Field label={r.whatCount} name="unitLabel" defaultValue={q?.unitLabel} placeholder={r.whatCountPlaceholder} maxLength={20} required />
        <Field label={r.perStamp} name="perStamp" inputMode="decimal" defaultValue={q ? fromMilli(q.milliPerStamp) : "1"} required />
        <Field label={r.maxQuantity} name="maxQuantity" inputMode="decimal" defaultValue={q ? fromMilli(q.maxMilli) : "50"} required hint={r.maxHint} />
      </>)}
      {type === "spend_points" && (<>
        <Field label={r.pesoPerPoint} name="pesoPerPoint" inputMode="decimal" defaultValue={s ? s.centavosPerPoint / 100 : 50} required />
        <Field label={r.maxPeso} name="maxPeso" inputMode="decimal" defaultValue={s ? s.maxCentavos / 100 : 20000} required hint={r.maxHint} />
      </>)}
      {along && <fieldset className="grid gap-2"><legend className="mb-1 font-bold">{r.claiming}</legend>
        {[false, true].map((on) => (
          <label key={String(on)} className={`flex min-h-12 cursor-pointer gap-3 border-2 p-3 ${stops === on ? "border-[#15171c] bg-[#ffd52e]" : "border-[#b9bcc4]"}`}>
            <input type="radio" name="along" value={on ? "on" : "off"} checked={stops === on} onChange={() => setStops(on)} className="size-5 flex-none accent-[#15171c]" /><span><b>{r.claims[on ? "on" : "off"][0]}</b><br />{r.claims[on ? "on" : "off"][1]}</span>
          </label>))}
      </fieldset>}
      <Field label={r.minutes} name="minMinutesBetween" inputMode="numeric" defaultValue={c.minMinutesBetween} required hint={r.minutesHint} />
      <Field label={r.expiry} name="expiryDays" inputMode="numeric" defaultValue={c.expiryDays ?? ""} hint={r.expiryHint} />
    </ActionForm>
  );
}
