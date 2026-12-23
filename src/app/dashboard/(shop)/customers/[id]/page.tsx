import { notFound } from "next/navigation";
import { z } from "zod";
import { Badge, Stat } from "@/components/ui/empty";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { outline } from "@/components/ui/styles";
import { dates, getT } from "@/i18n/server";
import { fromMilli, peso } from "@/lib/numbers";
import { requireOwner } from "@/lib/owner-session";
import { localPhone } from "@/lib/phone";
import { customerDetail } from "@/modules/reports/queries";
import { toCardView } from "@/themes/view";
import { CustomerPrivacy } from "./privacy-actions";
import { UndoButton } from "./undo-button";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { tenantId, shop } = await requireOwner();
  const id = (await params).id;
  if (!z.uuid().safeParse(id).success) notFound();
  const [t, d, c] = await Promise.all([getT(), dates(), customerDetail(tenantId, id)]);
  if (!c) notFound();
  const v = toCardView(c.card);
  const k = t.owner.customer;
  const config = c.card.config;
  const undone = new Set(c.history.map((e) => e.reversesId).filter(Boolean));
  const label = { earn: k.earn, redeem: k.redeem, expire: k.expire, reverse: k.reverse };
  const what = (e: (typeof c.history)[number]) =>
    e.kind === "redeem" ? e.reward : e.quantityMilli && config.type === "quantity_stamp" ? `${fromMilli(e.quantityMilli)} ${config.unitLabel}` : e.amountCentavos ? peso(e.amountCentavos) : e.kind === "reverse" ? e.reason : null;
  return (
    <div className="grid gap-9">
      <PageHead title={c.card.name} text={localPhone(c.card.phone)} back={{ href: "/dashboard/customers", label: k.back }}
        action={c.canText ? <a className={outline} href={`sms:${c.card.phone}?body=${encodeURIComponent(t.owner.customers.sms(shop.name))}`}><Icon name="text" />{k.textButton}</a> : undefined} />
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
        <Stat label={k.balance(v.kind)} value={v.balance} /><Stat label={k.visits} value={c.visits} />
        <Stat label={k.joined} value={<span className="text-2xl">{d.day.format(c.joined)}</span>} />
        <Stat label={k.lastVisit} value={<span className="text-2xl">{c.last ? d.day.format(c.last) : "–"}</span>} />
      </dl>
      <section className="grid gap-2">
        <h2 className="text-2xl font-extrabold">{k.readyTitle}</h2>
        {v.ready.length ? <ul className="flex flex-wrap gap-2">{v.ready.map((r) => <li key={r.id} className="flex items-center gap-2 bg-[#ffd52e] px-3 py-2 font-bold"><Icon name="gift" />{r.name}</li>)}</ul> : <p>{k.readyNone}</p>}
        {v.goal && v.goal.cost > v.balance && <p className="text-[#33363f]">{k.next(v.goal.cost - v.balance, v.kind, v.goal.name)}</p>}
        <p className="text-[15px] text-[#4b4f59]">{c.canText ? `${k.offers}: ${t.common.yes}` : k.noText}</p><p className="text-[15px] text-[#4b4f59]">{k.staffHint}</p>
      </section>
      <section>
        <h2 className="mb-2 text-2xl font-extrabold">{k.history}</h2>
        {c.history.length ? <ul className="divide-y border-y">{c.history.map((e) => {
          const gone = undone.has(e.id);
          return (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
              <span className={gone ? "text-[#4b4f59] line-through" : ""}><b>{label[e.kind]}</b>{what(e) && <> · {what(e)}</>} · <b className="tabular-nums">{e.units > 0 ? "+" : ""}{e.units}</b>
                <span className="block text-[15px] text-[#4b4f59] no-underline">{d.dayTime.format(e.at)}{e.staff && ` · ${k.by(e.staff)}`}</span></span>
              {gone ? <Badge tone="dark">{k.undoneMark}</Badge>
                : (e.kind === "earn" || e.kind === "redeem") && <UndoButton membershipId={id} entryId={e.id} what={`${label[e.kind]}${what(e) ? ` · ${what(e)}` : ""} · ${e.units > 0 ? "+" : ""}${e.units}`} />}
            </li>
          );
        })}</ul> : <p>{k.historyEmpty}</p>}
      </section>
      <CustomerPrivacy id={id} name={c.card.name} canText={c.canText} />
    </div>
  );
}
