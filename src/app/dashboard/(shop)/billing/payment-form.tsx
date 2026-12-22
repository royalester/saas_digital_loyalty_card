"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { peso } from "@/lib/numbers";
import { sendPayment } from "../../actions";
import { ActionForm, Field } from "../../ui";

type Plan = { id: string; name: string; price: number };
export function PaymentForm({ plans, months, methods, defaultPlan }: { plans: Plan[]; months: number[]; methods: ("gcash" | "bank")[]; defaultPlan: string }) {
  const g = useT().owner.billing;
  const [planId, setPlan] = useState(defaultPlan);
  const [count, setCount] = useState(1);
  const price = plans.find((p) => p.id === planId)?.price ?? 0;
  const choice = "flex min-h-12 cursor-pointer items-center gap-3 border-2 border-[#b9bcc4] px-3 has-checked:border-[#15171c] has-checked:bg-[#ffd52e]";
  return (
    <div className="border-2 border-[#15171c] p-5"><h2 className="mb-3 text-xl font-extrabold">{g.paid}</h2>
      <ActionForm action={sendPayment} submit={g.sendButton}>
        <fieldset className="grid grid-cols-2 gap-2"><legend className="mb-1 font-bold">{g.plan}</legend>
          {plans.map((p) => <label key={p.id} className={choice}><input type="radio" name="planId" value={p.id} checked={planId === p.id} onChange={() => setPlan(p.id)} className="size-5 accent-[#15171c]" />{p.name}</label>)}</fieldset>
        <label className="block font-bold">{g.months}
          <select name="months" value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-1 block min-h-12 w-full border-2 border-[#15171c] bg-white px-3 text-lg font-normal">
            {months.map((m) => <option key={m} value={m}>{g.monthN(m)}</option>)}</select></label>
        <p className="text-lg">{g.amount} <b data-testid="amount">{peso(price * count)}</b></p>
        <fieldset className="grid grid-cols-2 gap-2"><legend className="mb-1 font-bold">{g.paidBy}</legend>
          {methods.map((m, i) => <label key={m} className={choice}><input type="radio" name="method" value={m} defaultChecked={i === 0} className="size-5 accent-[#15171c]" />{m === "gcash" ? "GCash" : g.bank}</label>)}</fieldset>
        <Field label={g.reference} name="reference" autoComplete="off" required minLength={4} maxLength={40} hint={g.referenceHint} />
        <label className="block font-bold">{g.receipt}
          <input type="file" name="proof" accept="image/jpeg,image/png,image/webp" required className="mt-1 block w-full border-2 border-[#15171c] bg-white p-2 font-normal" /></label>
      </ActionForm>
    </div>
  );
}
