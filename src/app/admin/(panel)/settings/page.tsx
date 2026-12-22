import { paymentSettings } from "@/modules/billing/service";
import { ActionForm, Field } from "../../../dashboard/ui";
import { saveSettings } from "../../actions";

export default async function Settings() {
  const s = await paymentSettings();
  return (
    <div className="grid max-w-xl gap-4">
      <h2 className="text-2xl font-extrabold">Where shops send payments</h2>
      <p>Shown on every owner&apos;s Plan page. Leave a method empty to hide it. Owners can&apos;t send a payment until at least one method is filled in.</p>
      <ActionForm action={saveSettings} submit="Save payment details">
        <fieldset className="grid gap-3"><legend className="mb-1 text-lg font-bold">GCash</legend>
          <Field label="Account name" name="gcashName" defaultValue={s?.gcashName} maxLength={60} />
          <Field label="GCash number" name="gcashNumber" defaultValue={s?.gcashNumber} inputMode="tel" maxLength={20} /></fieldset>
        <fieldset className="grid gap-3"><legend className="mb-1 text-lg font-bold">Bank transfer</legend>
          <Field label="Bank" name="bankName" defaultValue={s?.bankName} maxLength={60} />
          <Field label="Account name" name="bankAccountName" defaultValue={s?.bankAccountName} maxLength={60} />
          <Field label="Account number" name="bankAccountNumber" defaultValue={s?.bankAccountNumber} maxLength={30} /></fieldset>
        <Field label="Note for owners (optional)" name="note" defaultValue={s?.note} maxLength={300} hint="For example: payments are checked within one working day." />
      </ActionForm>
    </div>
  );
}
