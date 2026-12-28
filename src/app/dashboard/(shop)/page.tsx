import Link from "next/link";
import { Tour } from "@/components/tour/tour";
import { Notice, Stat } from "@/components/ui/empty";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { dates, getT } from "@/i18n/server";
import { requireOwner } from "@/lib/owner-session";
import { team } from "@/modules/owners/service";
import { overview } from "@/modules/reports/queries";

type Recent = Awaited<ReturnType<typeof overview>>["recent"][number];

export default async function Overview({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const owner = await requireOwner();
  const { tenantId, shop } = owner;
  const [t, d, o, crew, q] = await Promise.all([getT(), dates(), overview(tenantId), team(owner), searchParams]);
  const h = t.owner.home;
  const describe = (r: Recent) => (r.kind === "earn" ? h.earned(r.units) : r.kind === "redeem" ? h.claimed(r.reward) : r.kind === "expire" ? h.expired(-r.units) : h.reversed(r.reason));
  const quick: [string, IconName, string, boolean?][] = [
    [`/poster/${shop.slug}`, "print", h.poster, true],
    ["/dashboard/team#people", "addPerson", h.addStaff],
    ["/dashboard/team#phones", "phone", h.connect],
    ["/dashboard/customers?inactive=30", "text", h.inviteBack],
  ];
  // A new shop sees the three steps to its first customer until they're done.
  const steps = [crew.people.length > 0, crew.devices.length > 0, o.members > 0];
  return (
    <div className="grid gap-9">
      <PageHead title={h.title} />
      {q.reset === "1" && <Notice ok>{t.owner.account.resetDone}</Notice>}
      {steps.some((done) => !done) && (
        <section className="grid gap-3 border-2 border-[#15171c] p-5">
          <h2 className="text-2xl font-extrabold">{h.startTitle}</h2>
          <ol className="grid gap-2">{h.startSteps.map((step, i) => (
            <li key={step} className="flex items-start gap-3 text-lg">
              <span className={`grid size-8 flex-none place-content-center font-extrabold ${steps[i] ? "bg-[#0d6b37] text-white" : "bg-[#ffd52e]"}`}>{steps[i] ? <Icon name="check" /> : i + 1}</span>
              <span className={steps[i] ? "line-through decoration-2" : ""}>{step}</span>
            </li>))}</ol>
        </section>
      )}
      <dl data-tour="stats" className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
        <Stat label={h.today} value={o.today} /><Stat label={h.month} value={o.visits} /><Stat label={h.given} value={o.redeemed} />
        <Stat label={h.members} value={o.plan.maxMembers ? h.of(o.members, o.plan.maxMembers) : o.members} />
      </dl>
      <section data-tour="quick"><h2 className="mb-3 text-2xl font-extrabold">{h.quick}</h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{quick.map(([href, icon, label, external]) => (
          <li key={href}>{external
            ? <a href={href} target="_blank" className="flex h-full min-h-24 flex-col justify-between gap-2 border-2 border-[#15171c] p-3 font-bold hover:bg-[#f1f2f4]"><Icon name={icon} className="size-7" />{label}</a>
            : <Link href={href} className="flex h-full min-h-24 flex-col justify-between gap-2 border-2 border-[#15171c] p-3 font-bold hover:bg-[#f1f2f4]"><Icon name={icon} className="size-7" />{label}</Link>}
          </li>))}</ul>
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        {o.due > 0 && <div className="border-2 border-[#15171c] p-5 md:col-span-2" data-testid="home-reminders">
          <h2 className="text-2xl font-extrabold leading-tight">{t.shop.reminders.home(o.due)}</h2>
          <p className="my-2">{t.shop.reminders.homeText(o.dueDays)}</p>
          <Link className="inline-flex min-h-12 items-center gap-1.5 font-bold underline" href="/dashboard/reminders"><Icon name="bell" />{t.shop.reminders.title}<Icon name="chevron" /></Link>
        </div>}
        <div className="bg-[#ffd52e] p-5">
          <h2 className="text-2xl font-extrabold leading-tight">{o.lapsed ? h.lapsed(o.lapsed) : h.noLapsed}</h2>
          <p className="my-2">{o.lapsed ? h.lapsedText : h.noLapsedText}</p>
          {o.lapsed > 0 && <Link className="inline-flex min-h-12 items-center gap-1.5 font-bold underline" href="/dashboard/customers?inactive=30">{h.seeWho}<Icon name="chevron" /></Link>}
        </div>
        <div className="border-2 p-5">
          <h2 className="text-2xl font-extrabold leading-tight">{o.visitors ? h.repeat(o.repeat, o.visitors) : h.noVisits}</h2>
          <p className="my-2">{o.visitors ? h.repeatText : h.noVisitsText}</p>
          <a className="inline-flex min-h-12 items-center gap-1.5 font-bold underline" href={`/poster/${shop.slug}`} target="_blank"><Icon name="print" />{h.poster}</a>
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-2xl font-extrabold">{h.latest}</h2>
        {o.recent.length ? <ul className="divide-y">{o.recent.map((r) => (
          <li key={r.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span><b>{r.customer}</b> {describe(r)}</span><span className="text-[#4b4f59]">{r.staff && `${r.staff}, `}{d.dayTime.format(r.at)}</span></li>))}</ul>
          : <p>{h.latestEmpty}</p>}
      </section>
      <Tour role="owner" />
    </div>
  );
}
