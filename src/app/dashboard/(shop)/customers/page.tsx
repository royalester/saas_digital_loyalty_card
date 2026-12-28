import Link from "next/link";
import { Locked } from "@/components/features/locked";
import { isOn } from "@/config/features";
import { accessFor } from "@/modules/features/service";
import { Empty } from "@/components/ui/empty";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { chip, field, outline, solid } from "@/components/ui/styles";
import { dates, getT } from "@/i18n/server";
import { requireOwner } from "@/lib/owner-session";
import { localPhone } from "@/lib/phone";
import { customers, SORTS, type CustomerFilter } from "@/modules/reports/queries";
import { withTenant } from "@/db/with-tenant";
import { getActiveProgram } from "@/modules/programs/queries";

const programKind = (tenantId: string) => withTenant(tenantId, async (tx) => ((await getActiveProgram(tx, tenantId)).config.type === "spend_points" ? "points" : "stamps") as "points" | "stamps");

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export default async function Customers({ searchParams }: Props) {
  const { tenantId, shop } = await requireOwner();
  const [t, d, p] = await Promise.all([getT(), dates(), searchParams]);
  const c = t.owner.customers;
  const download = (await accessFor(tenantId)).export;
  const q = typeof p.q === "string" ? p.q.slice(0, 60) : undefined;
  const inactive = [30, 60, 90].find((n) => String(n) === p.inactive);
  const ready = p.ready === "1";
  const sort = SORTS.find((s) => s === p.sort);
  const page = Math.min(10_000, Math.max(0, Number.parseInt(String(p.page ?? "0"), 10) || 0));
  const kind = (await programKind(tenantId));
  const { rows, more } = await customers(tenantId, { search: q, inactiveDays: inactive, ready, sort, page });
  const link = (change: Partial<CustomerFilter> & { inactive?: number }, path = "/dashboard/customers") => {
    const s = new URLSearchParams();
    const all = { q, inactive, ready: ready ? 1 : undefined, sort, ...change, ...("ready" in change ? { ready: change.ready ? 1 : undefined } : {}) };
    for (const [k, v] of Object.entries(all)) if (v) s.set(k, String(v));
    return `${path}?${s}`;
  };
  const text = encodeURIComponent(c.sms(shop.name));
  const filtered = !!(q || inactive || ready);
  const empty = q ? c.emptySearch : inactive ? c.emptyAway(inactive) : ready ? c.emptyReady : null;
  return (
    <div className="grid gap-5">
      <PageHead title={c.title} text={c.text} />
      <form className="flex gap-2" role="search">
        <label className="sr-only" htmlFor="customer-q">{c.searchLabel}</label>
        <input id="customer-q" name="q" type="search" defaultValue={q} placeholder={c.searchLabel} className={field + " mt-0 min-w-0 flex-1"} />
        {inactive && <input type="hidden" name="inactive" value={inactive} />}{ready && <input type="hidden" name="ready" value="1" />}{sort && <input type="hidden" name="sort" value={sort} />}
        <button className={solid}><Icon name="search" /><span className="sr-only sm:not-sr-only">{c.search}</span></button>
      </form>
      <nav aria-label={c.filters} className="flex flex-wrap gap-2">
        <Link href={link({ inactive: undefined, ready: false })} aria-current={!inactive && !ready ? "true" : undefined} className={chip(!inactive && !ready)}>{c.everyone}</Link>
        <Link href={link({ inactive: undefined, ready: !ready })} aria-current={ready ? "true" : undefined} className={chip(ready)}><Icon name="gift" />{c.ready}</Link>
        {[30, 60, 90].map((n) => <Link key={n} href={link({ inactive: n, ready: false })} aria-current={inactive === n ? "true" : undefined} className={chip(inactive === n)}>{c.away(n)}</Link>)}
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-bold">{c.count(rows.length, more)}</p>
        <nav aria-label={c.sort} className="flex flex-wrap items-center gap-2"><span>{c.sort}:</span>
          {SORTS.map((s) => <Link key={s} href={link({ sort: s === "new" ? undefined : s })} aria-current={(sort ?? "new") === s ? "true" : undefined}
            className={`min-h-12 content-center px-2 font-bold ${(sort ?? "new") === s ? "underline decoration-2 underline-offset-4" : "text-[#4b4f59]"}`}>{c.sorts[s]}</Link>)}</nav>
      </div>
      {rows.length ? <ul className="divide-y-2 border-y-2">{rows.map((r) => (
        <li key={r.id} className="flex items-stretch gap-2">
          <Link href={`/dashboard/customers/${r.id}`} className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 hover:bg-[#f1f2f4]">
            <span className="min-w-0"><b className="block truncate text-lg">{r.name}</b>{localPhone(r.phone)}</span>
            <span className="text-right"><b className="text-lg tabular-nums">{r.units}</b> {t.common.unit(kind, r.units)} <span className="text-[15px]">· {c.visits(r.visits)}</span><br />{r.last ? c.lastVisit(d.day.format(r.last)) : c.noVisit}</span>
          </Link>
          {inactive && <span className="flex items-center">{r.canText ? <a className={outline} href={`sms:${r.phone}?body=${text}`}><Icon name="text" />{c.sendText}</a> : <span className="w-24 text-[15px]">{c.noOffers}</span>}</span>}
        </li>))}</ul>
        : empty ? <p className="text-lg">{empty}</p>
        : <Empty icon="customers" title={c.emptyTitle} text={c.emptyText}><a className={solid} href={`/poster/${shop.slug}`} target="_blank"><Icon name="print" />{t.owner.home.poster}</a></Empty>}
      {inactive && rows.length > 0 && <p>{c.textNote}</p>}
      {rows.length > 0 && isOn(download) && <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><a className={outline} href={link({}, "/dashboard/customers/export")} download><Icon name="download" />{c.csv}</a><span className="text-[15px]">{filtered ? c.csvSome : c.csvAll} {c.csvPrivate}</span></p>}
      {rows.length > 0 && download === "locked" && <Locked tenantId={tenantId} feature="export" />}
      <div className="flex gap-2">{page > 0 && <Link className={outline} href={link({ page: page - 1 })}><Icon name="back" />{c.back}</Link>}{more && <Link className={outline} href={link({ page: page + 1 })}>{c.next}<Icon name="chevron" /></Link>}</div>
    </div>
  );
}
