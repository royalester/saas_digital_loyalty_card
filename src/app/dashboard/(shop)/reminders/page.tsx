import Link from "next/link";
import { notFound } from "next/navigation";
import { Locked } from "@/components/features/locked";
import { Empty } from "@/components/ui/empty";
import { PageHead } from "@/components/ui/shell";
import { field } from "@/components/ui/styles";
import { isHidden } from "@/config/features";
import { REMINDER_DAYS, reminderText } from "@/config/reminders";
import { withTenant } from "@/db/with-tenant";
import { dates, getT } from "@/i18n/server";
import { requireOwner } from "@/lib/owner-session";
import { localPhone } from "@/lib/phone";
import { accessFor } from "@/modules/features/service";
import { dueReminders } from "@/modules/reports/queries";
import { saveReminder } from "../../actions";
import { ActionForm, Field } from "../../ui";
import { SendReminder } from "./send";

export default async function Reminders() {
  const { tenantId, shop } = await requireOwner();
  const [t, d, { reminders: access }] = await Promise.all([getT(), dates(), accessFor(tenantId)]);
  if (isHidden(access)) notFound();
  const k = t.shop.reminders;
  const { settings, total, noOffers, rows } = await withTenant(tenantId, (tx) => dueReminders(tx, tenantId));
  if (access === "locked") return <div className="grid gap-7"><PageHead title={k.title} text={k.text(settings.days)} /><Locked tenantId={tenantId} feature="reminders" /></div>;
  return (
    <div className="grid gap-9">
      <PageHead title={k.title} text={settings.on ? k.text(settings.days) : k.off} />
      {settings.on && <section className="grid gap-3">
        {rows.length ? <><h2 className="text-2xl font-extrabold">{k.due(total)}</h2>
          <ul className="divide-y-2 border-y-2" data-testid="due-list">{rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2">
              <Link href={`/dashboard/customers/${r.id}`} className="min-w-0 py-1"><b className="block truncate text-lg underline">{r.name}</b>{localPhone(r.phone)}<br /><span className="text-[15px] text-[#4b4f59]">{t.owner.customers.lastVisit(d.day.format(r.last!))}</span></Link>
              <SendReminder id={r.id} name={r.name} href={`sms:${r.phone}?body=${encodeURIComponent(reminderText(settings.text, r.name, shop.name))}`} />
            </li>))}</ul>
          {total > rows.length && <p>{k.more(rows.length)}</p>}</> : <Empty icon="bell" title={k.none} text={k.how} />}
        {noOffers > 0 && <p>{k.noOffers(noOffers)}</p>}
      </section>}
      <section className="grid max-w-xl gap-4"><h2 className="text-2xl font-extrabold">{k.settings}</h2>
        {rows.length > 0 && <p>{k.how}</p>}
        <ActionForm action={saveReminder} submit={k.save} keep>
          <label className="flex min-h-12 items-start gap-3"><input type="checkbox" name="on" defaultChecked={settings.on} className="mt-0.5 size-6 flex-none accent-[#15171c]" /><span><b>{k.on}</b><br /><span className="text-[15px] text-[#4b4f59]">{k.onHint}</span></span></label>
          <Field label={k.days} name="days" type="number" inputMode="numeric" min={REMINDER_DAYS.min} max={REMINDER_DAYS.max} defaultValue={settings.days} required hint={k.daysHint} />
          <label className="block font-bold">{k.message}<textarea name="text" rows={4} maxLength={300} defaultValue={settings.text} className={`${field} py-2`} /><span className="mt-1 block text-[15px] font-normal text-[#4b4f59]">{k.messageHint}</span></label>
        </ActionForm>
      </section>
    </div>
  );
}
