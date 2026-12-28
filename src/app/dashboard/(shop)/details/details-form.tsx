"use client";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { outline, quiet } from "@/components/ui/styles";
import { DAYS, MAX_SERVICES, type Day, type ShopInfo } from "@/config/shop-info";
import { useT } from "@/i18n/client";
import { saveDetails } from "../../actions";
import { ActionForm, Field } from "../../ui";

type Row = { id: number; name: string; price: string; note: string };
type DayRow = { open: boolean; from: string; to: string };
const time = "min-h-12 w-full min-w-0 border-2 border-[#15171c] bg-white px-1.5 text-base sm:px-2 sm:text-lg";

/** Prices, hours and contacts in one form with one Save button. */
export function DetailsForm({ info }: { info: ShopInfo }) {
  const t = useT(), k = t.shop.details;
  const next = useRef(info.services?.length ?? 0);
  const [rows, setRows] = useState<Row[]>(() => (info.services ?? []).map((s, id) => ({ id, ...s })));
  const [days, setDays] = useState(() => Object.fromEntries(DAYS.map((d) => [d, { open: !!info.hours?.[d], from: info.hours?.[d]?.[0] ?? "08:00", to: info.hours?.[d]?.[1] ?? "20:00" }])) as Record<Day, DayRow>);
  const change = (id: number, part: Partial<Row>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...part } : r)));
  const day = (d: Day, part: Partial<DayRow>) => setDays((all) => ({ ...all, [d]: { ...all[d], ...part } }));
  return (
    <div className="max-w-2xl"><ActionForm action={saveDetails} submit={k.save} keep>
      <section className="grid gap-3"><h2 className="text-2xl font-extrabold">{k.services}</h2><p>{k.servicesText}</p>
        {rows.length ? <ul className="grid gap-3">{rows.map((r) => (
          <li key={r.id} className="grid gap-3 border-2 border-[#b9bcc4] p-3 sm:grid-cols-2" data-testid="service-row">
            <Field label={k.name} name="serviceName" value={r.name} onChange={(e) => change(r.id, { name: e.target.value })} placeholder={k.namePlaceholder} maxLength={60} />
            <Field label={k.price} name="servicePrice" value={r.price} onChange={(e) => change(r.id, { price: e.target.value })} placeholder={k.pricePlaceholder} maxLength={30} />
            <Field label={k.note} name="serviceNote" value={r.note} onChange={(e) => change(r.id, { note: e.target.value })} placeholder={k.notePlaceholder} maxLength={80} />
            <button type="button" className={`${quiet} justify-self-start self-end`} onClick={() => setRows((all) => all.filter((x) => x.id !== r.id))}><Icon name="x" />{k.remove(r.name)}</button>
          </li>))}</ul> : <p className="font-bold">{k.none}</p>}
        {rows.length < MAX_SERVICES && <button type="button" className={`${outline} justify-self-start`} onClick={() => setRows((all) => [...all, { id: next.current++, name: "", price: "", note: "" }])}><Icon name="plus" />{k.add}</button>}
      </section>
      <section className="mt-6 grid gap-3"><h2 className="text-2xl font-extrabold">{k.hours}</h2><p>{k.hoursText}</p>
        <ul className="divide-y-2 border-y-2">{DAYS.map((d) => {
          const v = days[d], name = t.shop.days[d];
          return (
            <li key={d} className="grid grid-cols-1 items-center gap-x-4 gap-y-1 py-2 sm:grid-cols-[11rem_1fr]">
              <label className="flex min-h-12 items-center gap-3 font-bold"><input type="checkbox" name={`open-${d}`} checked={v.open} onChange={(e) => day(d, { open: e.target.checked })} className="size-6 flex-none accent-[#15171c]" />{name}</label>
              {v.open ? <span className="flex items-center gap-2">
                <input type="time" name={`from-${d}`} aria-label={k.from(name)} value={v.from} onChange={(e) => day(d, { from: e.target.value })} required className={time} /><span aria-hidden="true">–</span>
                <input type="time" name={`to-${d}`} aria-label={k.to(name)} value={v.to} onChange={(e) => day(d, { to: e.target.value })} required className={time} />
              </span> : <span className="text-[#4b4f59]">{t.shop.public.closed}</span>}
            </li>);
        })}</ul>
        {days.mon.open && <button type="button" className={`${quiet} justify-self-start`} onClick={() => setDays((all) => Object.fromEntries(DAYS.map((d) => [d, { ...all[d], from: all.mon.from, to: all.mon.to }])) as Record<Day, DayRow>)}>{k.copy}</button>}
        <Field label={k.hoursNote} name="hoursNote" defaultValue={info.hoursNote} placeholder={k.hoursNotePlaceholder} maxLength={120} />
      </section>
      <section className="mt-6 grid gap-4"><h2 className="text-2xl font-extrabold">{k.contact}</h2><p>{k.contactText}</p>
        <Field label={k.phone} name="phone" type="tel" inputMode="tel" defaultValue={info.phone} maxLength={30} />
        <Field label={k.email} name="email" type="email" defaultValue={info.email} maxLength={100} />
        <Field label={k.link} name="link" inputMode="url" defaultValue={info.link} placeholder="facebook.com/" maxLength={300} />
        <Field label={k.address} name="address" defaultValue={info.address} maxLength={160} />
        <Field label={k.map} name="map" inputMode="url" defaultValue={info.map} hint={k.mapHint} maxLength={300} />
      </section>
    </ActionForm></div>
  );
}
