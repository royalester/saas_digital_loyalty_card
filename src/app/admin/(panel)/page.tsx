import Link from "next/link";
import { peso } from "@/lib/numbers";
import { overview, recentLog } from "@/modules/admin/service";
import { actionLabel, dateTime, why } from "./format";

export default async function AdminOverview() {
  const [o, log] = await Promise.all([overview(), recentLog(15)]);
  const stats = [["Shops", o.shops], ["New this week", o.newThisWeek], ["On trial", o.trial], ["Paying", o.paying], ["Paused", o.suspended], ["Customers, all shops", o.customers], ["Collected this month", peso(o.collectedThisMonth)]] as const;
  return (
    <div className="grid gap-9">
      {o.pendingPayments > 0 && <Link href="/admin/payments" className="block bg-[#ffd52e] p-5 text-2xl font-extrabold">{o.pendingPayments} payment{o.pendingPayments > 1 ? "s" : ""} waiting for you to check</Link>}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
        {stats.map(([label, n]) => <div key={label} className="flex flex-col-reverse justify-end"><dt>{label}</dt><dd className="text-4xl font-extrabold tabular-nums">{n}</dd></div>)}
      </dl>
      <section><h2 className="mb-2 text-2xl font-extrabold">Admin activity</h2>
        {log.length ? <ul className="divide-y">{log.map((l) => <li key={l.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span><b>{actionLabel[l.action] ?? l.action}</b>{l.shop && <> · {l.tenantId ? <Link className="underline" href={`/admin/shops/${l.tenantId}`}>{l.shop}</Link> : l.shop}</>}{why(l.detail) && <> · {why(l.detail)}</>}</span><span>{dateTime.format(l.createdAt)}</span></li>)}</ul>
          : <p>Nothing yet. Every admin action is listed here.</p>}
      </section>
    </div>
  );
}
