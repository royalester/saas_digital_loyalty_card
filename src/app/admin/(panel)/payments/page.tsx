import Image from "next/image";
import Link from "next/link";
import { ConfirmButton } from "@/components/ui/dialog";
import { PageHead } from "@/components/ui/shell";
import { dates, getT } from "@/i18n/server";
import { peso } from "@/lib/numbers";
import { listPayments } from "@/modules/admin/service";
import { approve } from "../../actions";
import { RejectForm } from "./reject-form";

export default async function Payments() {
  const [t, d, pending, approved, rejected] = await Promise.all([getT(), dates(), listPayments("pending"), listPayments("approved", 20), listPayments("rejected", 10)]);
  const g = t.admin.payments;
  const method = { gcash: "GCash", bank: g.bank } as const;
  return (
    <div className="grid gap-10">
      <PageHead title={g.title} text={g.text} />
      <section><h2 className="mb-3 text-2xl font-extrabold">{g.waiting}</h2>
        {pending.length ? <ul className="grid gap-4">{pending.map((p) => (
          <li key={p.id} className="grid gap-4 border-2 border-[#15171c] p-4 md:grid-cols-[10rem_1fr_auto]">
            <a href={`/admin/proof/${p.id}`} target="_blank" rel="noreferrer" className="relative block h-56 overflow-hidden border-2 border-[#b9bcc4] bg-[#f1f2f4] md:h-auto md:min-h-48">
              <Image src={`/admin/proof/${p.id}`} alt={g.receipt} fill unoptimized className="object-contain" sizes="10rem" />
            </a>
            <div>
              <p className="text-xl"><b>{peso(p.amountCentavos)}</b> {g.by(method[p.method], "")}<b>{p.reference}</b></p>
              <p><Link className="font-bold underline" href={`/admin/shops/${p.tenantId}`}>{p.shop}</Link> · {g.forPlan(p.planId, p.months, d.dayTime.format(p.createdAt))}</p>
              <p className="mt-2"><a className="inline-flex min-h-12 items-center font-bold underline" href={`/admin/proof/${p.id}`} target="_blank" rel="noreferrer">{g.openReceipt}</a></p>
            </div>
            <div className="grid content-start gap-3 md:w-64">
              <ConfirmButton look="solid" tone="normal" icon="check" label={g.approve(peso(p.amountCentavos))} title={g.approveTitle(peso(p.amountCentavos), p.shop ?? "")} text={g.approveText(p.months)} confirm={g.approve(peso(p.amountCentavos))} action={approve.bind(null, p.id)} />
              <RejectForm paymentId={p.id} />
            </div>
          </li>))}</ul> : <p className="text-lg">{g.nothing}</p>}
      </section>
      <section><h2 className="mb-2 text-2xl font-extrabold">{g.approved}</h2>
        {approved.length ? <ul className="divide-y">{approved.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span><b>{p.shop}</b> · {peso(p.amountCentavos)} · ref {p.reference}</span><span>{p.periodEndsAt && g.planTo(d.day.format(p.periodEndsAt))}</span></li>)}</ul> : <p>{g.none}</p>}
      </section>
      {rejected.length > 0 && <section><h2 className="mb-2 text-2xl font-extrabold">{g.rejected}</h2>
        <ul className="divide-y">{rejected.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span><b>{p.shop}</b> · {peso(p.amountCentavos)} · ref {p.reference}</span><span>{p.note}</span></li>)}</ul></section>}
    </div>
  );
}
