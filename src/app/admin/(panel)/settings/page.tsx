import Link from "next/link";
import { PageHead } from "@/components/ui/shell";
import { chip } from "@/components/ui/styles";
import { getT } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin-session";
import { paymentSettings } from "@/modules/billing/service";
import { catalogue } from "@/modules/features/admin";
import { ActionForm, Field } from "../../../dashboard/ui";
import { saveSettings } from "../../actions";
import { FeaturesPanel } from "./features-panel";
import { PlansPanel } from "./plans-panel";

const TABS = ["features", "plans", "payments"] as const;
export default async function Settings({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const [t, { tab: raw }] = await Promise.all([getT(), searchParams]);
  const tab = TABS.find((x) => x === raw) ?? "features";
  return (
    <div className="grid max-w-3xl gap-6">
      <PageHead title={t.admin.settings.title} />
      <nav aria-label={t.admin.settings.title} className="flex flex-wrap gap-2">{TABS.map((x) => (
        <Link key={x} href={`/admin/settings?tab=${x}`} aria-current={tab === x ? "page" : undefined} className={chip(tab === x)}>{t.features.admin.tabs[x]}</Link>))}</nav>
      {tab === "features" ? <FeaturesPanel data={await catalogue()} /> : tab === "plans" ? <PlansPanel data={await catalogue()} /> : <Payments />}
    </div>
  );
}

async function Payments() {
  const [t, s] = await Promise.all([getT(), paymentSettings()]);
  const g = t.admin.settings;
  return (
    <section className="grid max-w-xl gap-4">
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
    </section>
  );
}
