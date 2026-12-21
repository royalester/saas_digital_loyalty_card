import Link from "next/link";
import { requireOwner } from "@/lib/owner-session";
import { overview } from "@/modules/reports/queries";

const when = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
type Recent = Awaited<ReturnType<typeof overview>>["recent"][number];
const describe = (r: Recent) =>
  r.kind === "earn" ? `earned ${r.units}` : r.kind === "redeem" ? `claimed ${r.reward ?? "a reward"}` : r.kind === "expire" ? `had ${-r.units} expire` : `had an entry undone: ${r.reason}`;

export default async function Overview() {
  const { tenantId, shop } = await requireOwner();
  const o = await overview(tenantId);
  const stats = [
    ["Visits today", o.today], ["Visits, last 30 days", o.visits], ["Rewards given, last 30 days", o.redeemed],
    ["Customers with a card", o.plan.maxMembers ? `${o.members} of ${o.plan.maxMembers}` : o.members],
  ] as const;
  return (
    <div className="grid gap-9">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
        {stats.map(([label, n]) => <div key={label} className="flex flex-col-reverse justify-end"><dt>{label}</dt><dd className="text-4xl font-extrabold tabular-nums">{n}</dd></div>)}
      </dl>
      <section className="grid gap-4 md:grid-cols-2">
        <div className="bg-[#ffd52e] p-5">
          <h2 className="text-2xl font-extrabold leading-tight">{o.lapsed ? `${o.lapsed} customer${o.lapsed > 1 ? "s haven't" : " hasn't"} been back in 30 days` : "No customers have gone quiet"}</h2>
          <p className="my-2">{o.lapsed ? "Send them a message to invite them back." : "We'll show you who to invite back when it happens."}</p>
          {o.lapsed > 0 && <Link className="font-bold underline" href="/dashboard/customers?inactive=30">See who</Link>}
        </div>
        <div className="border-2 p-5">
          <h2 className="text-2xl font-extrabold leading-tight">{o.visitors ? `${o.repeat} of ${o.visitors} customers came back this month` : "No visits in the last 30 days"}</h2>
          <p className="my-2">{o.visitors ? "Counted when they visited more than once in 30 days." : "Put your poster on the counter so customers can join."}</p>
          <a className="font-bold underline" href={`/poster/${shop.slug}`} target="_blank">Print counter poster</a>
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-2xl font-extrabold">Latest activity</h2>
        {o.recent.length ? <ul className="divide-y">{o.recent.map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span><b>{r.customer}</b> {describe(r)}</span><span>{r.staff && `${r.staff}, `}{when.format(r.at)}</span></li>)}</ul>
          : <p>Nothing yet. Visits and rewards will show here.</p>}
      </section>
    </div>
  );
}
