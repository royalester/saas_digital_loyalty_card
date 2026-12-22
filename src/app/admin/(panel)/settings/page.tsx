import { PageHead } from "@/components/ui/shell";
import { getT } from "@/i18n/server";
import { paymentSettings } from "@/modules/billing/service";
import { ActionForm, Field } from "../../../dashboard/ui";
import { saveSettings } from "../../actions";

export default async function Settings() {
  const [t, s] = await Promise.all([getT(), paymentSettings()]);
  const g = t.admin.settings;
  return (
    <div className="grid max-w-xl gap-4">
      <PageHead title={g.title} />
      <h2 className="text-2xl font-extrabold">{g.heading}</h2>
      <p>{g.text}</p>
      <ActionForm action={saveSettings} submit={g.save}>
        <fieldset className="grid gap-3"><legend className="mb-1 text-lg font-bold">{g.gcash}</legend>
          <Field label={g.accountName} name="gcashName" defaultValue={s?.gcashName} maxLength={60} />
          <Field label={g.gcashNumber} name="gcashNumber" defaultValue={s?.gcashNumber} inputMode="tel" maxLength={20} /></fieldset>
        <fieldset className="grid gap-3"><legend className="mb-1 text-lg font-bold">{g.bankTransfer}</legend>
          <Field label={g.bank} name="bankName" defaultValue={s?.bankName} maxLength={60} />
          <Field label={g.accountName} name="bankAccountName" defaultValue={s?.bankAccountName} maxLength={60} />
          <Field label={g.accountNumber} name="bankAccountNumber" defaultValue={s?.bankAccountNumber} maxLength={30} /></fieldset>
        <Field label={g.note} name="note" defaultValue={s?.note} maxLength={300} hint={g.noteHint} />
      </ActionForm>
    </div>
  );
}
