import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { chip, outline } from "@/components/ui/styles";
import { dates, getT } from "@/i18n/server";
import { adminLogPage, logGroups, type LogGroup } from "@/modules/admin/service";
import { why } from "../format";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export default async function AdminLog({ searchParams }: Props) {
  const [t, d, p] = await Promise.all([getT(), dates(), searchParams]);
  const g = t.admin.log;
  const group = logGroups.find((x) => x === p.group);
  const page = Math.min(10_000, Math.max(0, Number.parseInt(String(p.page ?? "0"), 10) || 0));
  const { rows, more } = await adminLogPage({ group, page });
  const link = (change: { group?: LogGroup | null; page?: number }) => {
    const s = new URLSearchParams();
    const all = { group: change.group === null ? undefined : (change.group ?? group), page: change.page };
    for (const [k, v] of Object.entries(all)) if (v) s.set(k, String(v));
    return `/admin/log?${s}`;
  };
  return (
    <div className="grid gap-5">
      <PageHead title={g.title} text={g.text} />
      <nav aria-label={g.title} className="flex flex-wrap gap-2">
        <Link href={link({ group: null })} aria-current={!group ? "true" : undefined} className={chip(!group)}>{g.filters.all}</Link>
        {logGroups.map((x) => <Link key={x} href={link({ group: x })} aria-current={group === x ? "true" : undefined} className={chip(group === x)}>{g.filters[x]}</Link>)}
      </nav>
      {rows.length ? <ul className="divide-y border-y">{rows.map((l) => (
        <li key={l.id} className="flex flex-wrap justify-between gap-x-6 py-2.5">
          <span><b>{t.admin.actions[l.action] ?? l.action}</b>{l.shop && <> · {l.tenantId ? <Link className="underline" href={`/admin/shops/${l.tenantId}`}>{l.shop}</Link> : l.shop}</>}{why(l.detail, t.admin.notFound) && <> · {why(l.detail, t.admin.notFound)}</>}</span>
          <span className="text-[#4b4f59]">{d.dayTime.format(l.createdAt)}</span>
        </li>))}</ul> : <p className="text-lg">{g.empty}</p>}
      <div className="flex gap-2">{page > 0 && <Link className={outline} href={link({ page: page - 1 })}><Icon name="back" />{g.back}</Link>}{more && <Link className={outline} href={link({ page: page + 1 })}>{g.next}<Icon name="chevron" /></Link>}</div>
    </div>
  );
}
