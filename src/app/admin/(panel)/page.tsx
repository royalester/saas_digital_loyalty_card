import Link from "next/link";
import { Tour } from "@/components/tour/tour";
import { Stat } from "@/components/ui/empty";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { solid } from "@/components/ui/styles";
import { dates, getT } from "@/i18n/server";
import { peso } from "@/lib/numbers";
import { needsAttention, overview, recentLog } from "@/modules/admin/service";
import { why } from "./format";

export default async function AdminOverview() {
  const [t, d, o, todo, log] = await Promise.all([getT(), dates(), overview(), needsAttention(), recentLog(8)]);
  const v = t.admin.overview;
  const groups: [string, IconName, { id: string; name: string; date: Date }[], (date: string) => string][] = [
    [v.grace, "clock", todo.grace, v.until], [v.trialEnding, "clock", todo.trialsEnding, v.ends], [v.paused, "pause", todo.paused, v.since],
  ];
  const clear = !todo.payments && groups.every(([, , list]) => !list.length);
  return (
    <div className="grid gap-10">
      <PageHead title={v.title} />
      <section data-tour="attention" className="grid gap-4">
        <h2 className="text-2xl font-extrabold">{v.attention}</h2>
        {clear && <p className="flex items-center gap-2 border-2 border-[#0d6b37] bg-[#e7f5ec] p-4 text-lg font-bold text-[#0a5229]"><Icon name="ok" />{v.allClear}</p>}
        {todo.payments > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#ffd52e] p-5">
            <p className="flex items-center gap-2 text-2xl font-extrabold"><Icon name="receipt" className="size-7" />{v.payments(todo.payments)}</p>
            <Link href="/admin/payments" className={solid}>{v.checkPayments}<Icon name="chevron" /></Link>
          </div>
        )}
        {groups.filter(([, , list]) => list.length).map(([title, icon, list, when]) => (
          <div key={title} className="border-2 border-[#15171c] p-4">
            <h3 className="mb-2 flex items-center gap-2 text-xl font-extrabold"><Icon name={icon} />{title}</h3>
            <ul className="divide-y">{list.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2"><span><b>{s.name}</b> · {when(d.day.format(s.date))}</span>
                <Link href={`/admin/shops/${s.id}`} className="inline-flex min-h-12 items-center gap-1 font-bold underline">{v.open}<Icon name="chevron" /></Link></li>))}</ul>
          </div>
        ))}
      </section>
      <section><h2 className="mb-3 text-2xl font-extrabold">{v.numbers}</h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
          <Stat label={v.stats.shops} value={o.shops} /><Stat label={v.stats.newThisWeek} value={o.newThisWeek} /><Stat label={v.stats.trial} value={o.trial} /><Stat label={v.stats.paying} value={o.paying} />
          <Stat label={v.stats.paused} value={o.suspended} /><Stat label={v.stats.customers} value={o.customers} /><Stat label={v.stats.collected} value={peso(o.collectedThisMonth)} />
        </dl>
      </section>
      <section><h2 className="mb-2 text-2xl font-extrabold">{v.activity}</h2>
        {log.length ? <ul className="divide-y">{log.map((l) => <li key={l.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span><b>{t.admin.actions[l.action] ?? l.action}</b>{l.shop && <> · {l.tenantId ? <Link className="underline" href={`/admin/shops/${l.tenantId}`}>{l.shop}</Link> : l.shop}</>}{why(l.detail, t.admin.notFound) && <> · {why(l.detail, t.admin.notFound)}</>}</span><span className="text-[#4b4f59]">{d.dayTime.format(l.createdAt)}</span></li>)}</ul>
          : <p>{v.activityEmpty}</p>}
        <Link href="/admin/log" className="mt-2 inline-flex min-h-12 items-center gap-1 font-bold underline">{v.seeLog}<Icon name="chevron" /></Link>
      </section>
      <Tour role="admin" />
    </div>
  );
}
