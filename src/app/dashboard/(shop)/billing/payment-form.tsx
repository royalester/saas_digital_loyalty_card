"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { peso } from "@/lib/numbers";
import { quote } from "@/modules/billing/quote";
import { sendPayment } from "../../actions";
import { ActionForm, Field } from "../../ui";

type Plan = { id: string; name: string; price: number; features: string[] };
type Addon = { key: string; name: string; price: number };
type Props = {
  plans: Plan[]; addons: Addon[]; months: number[]; methods: ("gcash" | "bank")[]; defaultPlan: string;
  /** The paid plan the shop is on now, if it still has days left. */
  current: { planId: string; features: string[]; daysLeft: number; covered: Record<string, number> } | null;
  /** Add-ons ticked to start with, so a renewal keeps them. */
  renewing: string[];
};
export function PaymentForm({ plans, addons, months, methods, defaultPlan, current, renewing }: Props) {
  const t = useT();
  const g = t.owner.billing, f = t.features.owner;
  const [kind, setKind] = useState<"plan" | "addons">("plan");
  const [planId, setPlan] = useState(defaultPlan);
  const [count, setCount] = useState(1);
  const [picked, setPicked] = useState(renewing);

  // Add-ons the shop could start using today, on the plan it already has.
  const extra = current ? addons.filter((a) => !current.features.includes(a.key) && (current.covered[a.key] ?? 0) < current.daysLeft) : [];
  const adding = kind === "addons" && !!current;
  const plan = plans.find((p) => p.id === planId);
  const offered = adding ? extra : addons.filter((a) => plan && !plan.features.includes(a.key));
  const chosen = offered.filter((a) => picked.includes(a.key));
  const { items, total } = quote({
    kind: adding ? "addons" : "plan", plan: { key: planId, name: plan?.name ?? "", centavos: plan?.price ?? 0 }, months: count,
    addons: chosen.map((a) => ({ key: a.key, name: a.name, centavos: a.price })),
    daysLeft: adding || current?.planId === planId ? (current?.daysLeft ?? 0) : 0, covered: current?.covered ?? {},
  });
  const choice = "flex min-h-12 cursor-pointer items-center gap-3 border-2 border-[#b9bcc4] px-3 has-checked:border-[#15171c] has-checked:bg-[#ffd52e]";
  const dot = "size-5 flex-none accent-[#15171c]";
  return (
    <div className="border-2 border-[#15171c] p-5"><h2 className="mb-3 text-xl font-extrabold">{g.paid}</h2>
      <ActionForm action={sendPayment} submit={g.sendButton} keep>
        {extra.length > 0 ? (
          <fieldset className="grid grid-cols-2 gap-2"><legend className="mb-1 font-bold">{f.payFor}</legend>
            {(["plan", "addons"] as const).map((k) => <label key={k} className={choice}><input type="radio" name="kind" value={k} checked={kind === k} onChange={() => { setKind(k); setPicked(k === "plan" ? renewing : []); }} className={dot} />{k === "plan" ? f.payPlan : f.payAddons}</label>)}</fieldset>
        ) : <input type="hidden" name="kind" value="plan" />}
        {adding ? <p>{f.addonsNow(current.daysLeft)}</p> : <>
          <fieldset className="grid grid-cols-2 gap-2"><legend className="mb-1 font-bold">{g.plan}</legend>
            {plans.map((p) => <label key={p.id} className={choice}><input type="radio" name="planId" value={p.id} checked={planId === p.id} onChange={() => setPlan(p.id)} className={dot} />{p.name}</label>)}</fieldset>
          <label className="block font-bold">{g.months}
            <select name="months" value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-1 block min-h-12 w-full border-2 border-[#15171c] bg-white px-3 text-lg font-normal">
              {months.map((m) => <option key={m} value={m}>{g.monthN(m)}</option>)}</select></label>
        </>}
        {offered.length > 0 && <fieldset className="grid gap-2"><legend className="mb-1 font-bold">{adding ? f.addonsPick : f.addonsLegend}</legend>
          {offered.map((a) => <label key={a.key} className={choice + " py-2"}><input type="checkbox" name="addons" value={a.key} checked={picked.includes(a.key)} onChange={(e) => setPicked(e.target.checked ? [...picked, a.key] : picked.filter((k) => k !== a.key))} className={dot} />
            <span>{a.name}<br /><span className="text-[15px]">{peso(a.price)}{g.perMonth}</span></span></label>)}</fieldset>}
        <div>
          {chosen.length > 0 && <ul className="mb-2 border-y-2">{items.map((i) => (
            <li key={i.key} className="flex justify-between gap-4 py-1"><span>{i.name}{i.days ? <span className="block text-[15px]">{adding ? f.daysOnly(i.days) : f.daysOf(i.days)}</span> : null}</span><span className="tabular-nums">{peso(i.centavos)}</span></li>))}</ul>}
          <p className="text-lg">{g.amount} <b data-testid="amount">{peso(total)}</b></p><input type="hidden" name="shown" value={total} />
        </div>
        <fieldset className="grid grid-cols-2 gap-2"><legend className="mb-1 font-bold">{g.paidBy}</legend>
          {methods.map((m, i) => <label key={m} className={choice}><input type="radio" name="method" value={m} defaultChecked={i === 0} className={dot} />{m === "gcash" ? "GCash" : g.bank}</label>)}</fieldset>
        <Field label={g.reference} name="reference" autoComplete="off" required minLength={4} maxLength={40} hint={g.referenceHint} />
        <label className="block font-bold">{g.receipt}
          <input type="file" name="proof" accept="image/jpeg,image/png,image/webp" required className="mt-1 block w-full border-2 border-[#15171c] bg-white p-2 font-normal" /></label>
      </ActionForm>
    </div>
  );
}
