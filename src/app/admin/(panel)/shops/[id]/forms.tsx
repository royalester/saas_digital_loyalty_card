"use client";
import { useActionState } from "react";
import { useDates, useT } from "@/i18n/client";
import { localPhone } from "@/lib/phone";
import { ActionForm, Field, Message, Select } from "../../../../dashboard/ui";
import { solid } from "@/components/ui/styles";
import { lookupCustomer, setOwnerDisabled, setPlan } from "../../../actions";

const Reason = ({ label, hint }: { label: string; hint?: string }) => <Field label={label} name="reason" required minLength={3} maxLength={200} hint={hint} />;

export function PlanForm({ tenantId, plans, planId, endsOn, trial }: { tenantId: string; plans: { id: string; name: string }[]; planId: string; endsOn: string; trial: boolean }) {
  const h = useT().admin.shop;
  return (
    <ActionForm action={setPlan.bind(null, tenantId)} submit={h.savePlan}>
      <Select label={h.planField} name="planId" defaultValue={planId}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
      <Field label={h.lastDay} name="endsOn" type="date" defaultValue={endsOn} hint={h.lastDayHint} />
      <label className="flex min-h-12 items-center gap-3 font-bold"><input type="checkbox" name="trial" defaultChecked={trial} className="size-5 accent-[#15171c]" />{h.trialBox}</label>
      <Reason label={h.reason} />
    </ActionForm>
  );
}

export function OwnerForm({ tenantId, userId, disabled }: { tenantId: string; userId: string; disabled: boolean }) {
  const h = useT().admin.shop;
  return (
    <details><summary className="min-h-12 cursor-pointer content-center font-bold underline">{disabled ? h.enable : h.disable}</summary>
      <div className="mt-2"><ActionForm action={setOwnerDisabled.bind(null, tenantId, userId, !disabled)} submit={disabled ? h.enableButton : h.disableButton}><Reason label={h.reason} hint={disabled ? undefined : h.disableHint} /></ActionForm></div>
    </details>
  );
}

export function LookupForm({ tenantId }: { tenantId: string }) {
  const t = useT();
  const h = t.admin.shop;
  const yes = t.common.yes;
  const d = useDates();
  const [state, run, busy] = useActionState(lookupCustomer.bind(null, tenantId), null);
  const c = state?.ok ? state.data : null;
  const r = h.result;
  return (
    <form action={run} className="grid gap-3">
      <Field label={h.phone} name="phone" type="tel" inputMode="tel" required />
      <Reason label={h.reason} hint={h.lookupHint} />
      <button className={solid + " justify-self-start"} disabled={busy}>{h.lookUp}</button>
      {state && !state.ok && <Message state={state} />}
      {state?.ok && (c ? <dl role="status" className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 bg-[#f1f2f4] p-3">
        <dt>{r.name}</dt><dd><b>{c.name}</b></dd><dt>{r.number}</dt><dd>{localPhone(c.phone)}</dd><dt>{r.balance}</dt><dd>{c.units}</dd><dt>{r.visits}</dt><dd>{c.visits}</dd>
        <dt>{r.joined}</dt><dd>{d.day.format(new Date(c.joined))}</dd><dt>{r.onPhone}</dt><dd>{c.hasPhone ? yes : r.moved}</dd>
      </dl> : <p role="status" className="bg-[#f1f2f4] p-3">{h.notFound}</p>)}
    </form>
  );
}
