import Link from "next/link";
import { templateFor } from "@/config/shop-templates";
import { listShops, type ShopFilter } from "@/modules/admin/service";
import { outline, solid } from "../../../dashboard/styles";
import { date, stateLabel } from "../format";

const filters: [ShopFilter, string][] = [["all", "All"], ["trial", "Trial"], ["paying", "Paying"], ["free", "Free"], ["suspended", "Paused"]];
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export default async function Shops({ searchParams }: Props) {
  const p = await searchParams;
  const q = typeof p.q === "string" ? p.q.slice(0, 60) : undefined;
  const filter = filters.find(([f]) => f === p.filter)?.[0] ?? "all";
  const page = Math.min(10_000, Math.max(0, Number.parseInt(String(p.page ?? "0"), 10) || 0));
  const { rows, more, total } = await listShops({ q, filter, page });
  const link = (change: { filter?: ShopFilter; page?: number }) => {
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, filter, ...change })) if (v && v !== "all") s.set(k, String(v));
    return `/admin/shops?${s}`;
  };
  return (
    <div className="grid gap-5">
      <form className="flex gap-2"><input name="q" defaultValue={q} aria-label="Search shops" placeholder="Shop name or address" className="min-h-12 min-w-0 flex-1 border-2 border-[#15171c] px-3 text-lg" />
        {filter !== "all" && <input type="hidden" name="filter" value={filter} />}<button className={solid}>Search</button></form>
      <nav aria-label="Filter" className="flex flex-wrap gap-2">{filters.map(([f, label]) => <Link key={f} href={link({ filter: f })} aria-current={filter === f ? "true" : undefined} className={filter === f ? solid : outline}>{label}</Link>)}</nav>
      <p>{total} shop{total === 1 ? "" : "s"}</p>
      {rows.length ? <ul className="divide-y-2 border-y-2">{rows.map((s) => (
        <li key={s.id}><Link href={`/admin/shops/${s.id}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 hover:bg-[#f3f4f6]">
          <span><b className="text-lg">{s.name}</b>{s.suspendedAt && <span className="ml-2 bg-[#a30f1d] px-2 py-0.5 text-sm font-bold text-white">Paused</span>}<br />{templateFor(s.shopType).label} · joined {date.format(s.createdAt)}</span>
          <span className="text-right"><b>{stateLabel[s.state]}{s.state !== "free" && s.planId ? ` · ${s.planId}` : ""}</b>{s.endsAt && s.state !== "free" ? ` to ${date.format(s.endsAt)}` : ""}<br />{s.customers} customer{s.customers === 1 ? "" : "s"} · {s.lastActivity ? `last visit ${date.format(s.lastActivity)}` : "no visits yet"}</span>
        </Link></li>))}</ul> : <p className="text-lg">No shops match.</p>}
      <div className="flex gap-2">{page > 0 && <Link className={outline} href={link({ page: page - 1 })}>Back</Link>}{more && <Link className={outline} href={link({ page: page + 1 })}>Next</Link>}</div>
    </div>
  );
}
