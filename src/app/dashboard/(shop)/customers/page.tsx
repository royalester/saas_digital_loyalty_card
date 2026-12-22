import Link from "next/link";
import { requireOwner } from "@/lib/owner-session";
import { localPhone } from "@/lib/phone";
import { customers } from "@/modules/reports/queries";
import { outline, solid } from "../../styles";

const day = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export default async function Customers({ searchParams }: Props) {
  const { tenantId, shop } = await requireOwner();
  const p = await searchParams;
  const q = typeof p.q === "string" ? p.q.slice(0, 60) : undefined;
  const inactive = [30, 60, 90].find((n) => String(n) === p.inactive);
  const page = Math.min(10_000, Math.max(0, Number.parseInt(String(p.page ?? "0"), 10) || 0));
  const { rows, more } = await customers(tenantId, { search: q, inactiveDays: inactive, page });
  const link = (change: { inactive?: number; page?: number }, path = "/dashboard/customers") => {
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, inactive, ...change })) if (v) s.set(k, String(v));
    return `${path}?${s}`;
  };
  const text = encodeURIComponent(`Hi! Miss ka na namin sa ${shop.name}. Balik ka soon, naghihintay ang loyalty card mo!`);
  const empty = q ? "No customers match that search." : inactive ? `Nobody has been away for ${inactive} days or more.` : "No customers yet. Put your poster on the counter to get started.";
  return (
    <div className="grid gap-5">
      <form className="flex gap-2">
        <input name="q" defaultValue={q} aria-label="Search by name or number" placeholder="Name or number" className="min-h-12 min-w-0 flex-1 border-2 border-[#15171c] px-3 text-lg" />
        {inactive && <input type="hidden" name="inactive" value={inactive} />}<button className={solid}>Search</button>
      </form>
      <nav aria-label="Filter" className="flex flex-wrap gap-2">{[undefined, 30, 60, 90].map((n) => <Link key={n ?? 0} href={link({ inactive: n })} aria-current={inactive === n ? "true" : undefined} className={inactive === n ? solid : outline}>{n ? `Away ${n}+ days` : "Everyone"}</Link>)}</nav>
      {rows.length ? <ul className="divide-y-2 border-y-2">{rows.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
          <span><b className="text-lg">{c.name}</b><br />{localPhone(c.phone)}</span>
          <span className="flex items-center gap-5"><span className="text-right"><b className="text-lg tabular-nums">{c.units}</b><br />{c.last ? `Last visit ${day.format(c.last)}` : "No visits yet"}</span>
            {inactive && (c.canText ? <a className={outline} href={`sms:${c.phone}?body=${text}`}>Text</a> : <span className="w-24 text-[15px]">Didn&apos;t agree to offers</span>)}</span>
        </li>))}</ul> : <p className="text-lg">{empty}</p>}
      {inactive && rows.length > 0 && <p>Text opens a ready message on your phone. Your mobile plan&apos;s usual charges apply.</p>}
      {rows.length > 0 && <p><a className={outline} href={link({}, "/dashboard/customers/export")} download>Download CSV</a> <span className="ml-2 text-[15px]">{q || inactive ? "Just the customers shown by this search or filter." : "All your customers."} Opens in Excel or Google Sheets. Keep it private.</span></p>}
      <div className="flex gap-2">{page > 0 && <Link className={outline} href={link({ page: page - 1 })}>Back</Link>}{more && <Link className={outline} href={link({ page: page + 1 })}>Next</Link>}</div>
    </div>
  );
}
