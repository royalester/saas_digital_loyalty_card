import Link from "next/link";
import { Badge } from "@/components/ui/empty";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { chip, field, outline, solid } from "@/components/ui/styles";
import { templateFor } from "@/config/shop-templates";
import { dates, getT } from "@/i18n/server";
import { listShops, type ShopFilter } from "@/modules/admin/service";

const filters: ShopFilter[] = ["all", "trial", "paying", "free", "suspended"];
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export default async function Shops({ searchParams }: Props) {
  const [t, d, p] = await Promise.all([getT(), dates(), searchParams]);
  const h = t.admin.shops;
  const q = typeof p.q === "string" ? p.q.slice(0, 60) : undefined;
  const filter = filters.find((f) => f === p.filter) ?? "all";
  const page = Math.min(10_000, Math.max(0, Number.parseInt(String(p.page ?? "0"), 10) || 0));
  const { rows, more, total } = await listShops({ q, filter, page });
  const link = (change: { filter?: ShopFilter; page?: number }) => {
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, filter, ...change })) if (v && v !== "all") s.set(k, String(v));
    return `/admin/shops?${s}`;
  };
  return (
    <div className="grid gap-5">
      <PageHead title={h.title} text={h.text} />
      <form className="flex gap-2" role="search"><label className="sr-only" htmlFor="shop-q">{h.searchLabel}</label>
        <input id="shop-q" name="q" type="search" defaultValue={q} placeholder={h.searchPlaceholder} className={field + " mt-0 min-w-0 flex-1"} />
        {filter !== "all" && <input type="hidden" name="filter" value={filter} />}<button className={solid}><Icon name="search" />{h.search}</button></form>
      <nav aria-label={h.title} className="flex flex-wrap gap-2">{filters.map((f) => <Link key={f} href={link({ filter: f })} aria-current={filter === f ? "true" : undefined} className={chip(filter === f)}>{h.filters[f]}</Link>)}</nav>
      <p className="font-bold">{h.count(total)}</p>
      {rows.length ? <ul className="divide-y-2 border-y-2">{rows.map((s) => (
        <li key={s.id}><Link href={`/admin/shops/${s.id}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 hover:bg-[#f1f2f4]">
          <span><b className="text-lg">{s.name}</b>{s.suspendedAt && <span className="ml-2"><Badge tone="red">{h.paused}</Badge></span>}<br />{templateFor(s.shopType).label} · {h.joined(d.day.format(s.createdAt))}</span>
          <span className="text-right"><b>{t.admin.state[s.state]}{s.state !== "free" && s.planId ? ` · ${s.planId}` : ""}</b>{s.endsAt && s.state !== "free" ? h.to(d.day.format(s.endsAt)) : ""}<br />{h.customers(s.customers)} · {s.lastActivity ? h.lastVisit(d.day.format(s.lastActivity)) : h.noVisits}</span>
        </Link></li>))}</ul> : <p className="text-lg">{h.none}</p>}
      <div className="flex gap-2">{page > 0 && <Link className={outline} href={link({ page: page - 1 })}><Icon name="back" />{h.back}</Link>}{more && <Link className={outline} href={link({ page: page + 1 })}>{h.next}<Icon name="chevron" /></Link>}</div>
    </div>
  );
}
