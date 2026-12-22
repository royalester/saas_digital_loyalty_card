"use client";
import { useActionState } from "react";
import { localPhone } from "@/lib/phone";
import { ActionForm, Field } from "../../../../dashboard/ui";
import { solid } from "../../../../dashboard/styles";
import { lookupCustomer, resumeShop, setOwnerDisabled, setPlan, suspendShop } from "../../../actions";

const Reason = ({ hint }: { hint?: string }) => <Field label="Reason (saved in the admin log)" name="reason" required minLength={3} maxLength={200} hint={hint} />;

export function PlanForm({ tenantId, plans, planId, endsOn, trial }: { tenantId: string; plans: { id: string; name: string }[]; planId: string; endsOn: string; trial: boolean }) {
  return (
    <ActionForm action={setPlan.bind(null, tenantId)} submit="Save plan">
      <label className="block font-bold">Plan<select name="planId" defaultValue={planId} className="mt-1 block min-h-12 w-full border-2 border-[#15171c] bg-white px-3 text-lg font-normal">{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <Field label="Last day" name="endsOn" type="date" defaultValue={endsOn} hint="Empty means it never ends." />
      <label className="flex items-center gap-3 font-bold"><input type="checkbox" name="trial" defaultChecked={trial} className="size-5 accent-[#15171c]" />Free trial (no grace period when it ends)</label>
      <Reason />
    </ActionForm>
  );
}

export const SuspendForm = ({ tenantId, suspended }: { tenantId: string; suspended: boolean }) => (
  <ActionForm action={(suspended ? resumeShop : suspendShop).bind(null, tenantId)} submit={suspended ? "Resume shop" : "Pause shop"}><Reason hint={suspended ? undefined : "The owner sees this on their dashboard."} /></ActionForm>
);

export const OwnerForm = ({ tenantId, userId, disabled }: { tenantId: string; userId: string; disabled: boolean }) => (
  <details><summary className="cursor-pointer font-bold underline">{disabled ? "Enable sign-in" : "Disable sign-in"}</summary>
    <div className="mt-2"><ActionForm action={setOwnerDisabled.bind(null, tenantId, userId, !disabled)} submit={disabled ? "Enable account" : "Disable account"}><Reason hint={disabled ? undefined : "For a stolen password or misuse. Their shop keeps working."} /></ActionForm></div>
  </details>
);

export function LookupForm({ tenantId }: { tenantId: string }) {
  const [state, run, busy] = useActionState(lookupCustomer.bind(null, tenantId), null);
  const c = state?.ok ? state.data : null;
  return (
    <form action={run} className="grid gap-3">
      <Field label="Mobile number" name="phone" type="tel" inputMode="tel" required />
      <Reason hint={'For example: "Owner asked why Ana\'s stamps are missing".'} />
      <button className={solid + " justify-self-start"} disabled={busy}>Look up</button>
      {state && !state.ok && <p role="alert" className="border-2 border-[#a30f1d] p-3 font-bold text-[#a30f1d]">{state.message}</p>}
      {state?.ok && (c ? <dl role="status" className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 bg-[#f3f4f6] p-3">
        <dt>Name</dt><dd><b>{c.name}</b></dd><dt>Number</dt><dd>{localPhone(c.phone)}</dd><dt>Balance</dt><dd>{c.units}</dd><dt>Visits</dt><dd>{c.visits}</dd>
        <dt>Joined</dt><dd>{new Date(c.joined).toLocaleDateString("en-PH", { timeZone: "Asia/Manila" })}</dd><dt>Card on a phone</dt><dd>{c.hasPhone ? "Yes" : "No (moved or removed)"}</dd>
      </dl> : <p role="status" className="bg-[#f3f4f6] p-3">No customer with that number at this shop.</p>)}
    </form>
  );
}
