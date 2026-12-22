import Link from "next/link";
import { peso } from "@/lib/numbers";
import { listPayments } from "@/modules/admin/service";
import { ConfirmButton } from "../../../dashboard/ui";
import { approve } from "../../actions";
import { dateTime } from "../format";
import { RejectForm } from "./reject-form";

const method = { gcash: "GCash", bank: "Bank" } as const;
export default async function Payments() {
  const [pending, approved, rejected] = await Promise.all([listPayments("pending"), listPayments("approved", 20), listPayments("rejected", 10)]);
  return (
    <div className="grid gap-10">
      <section><h2 className="mb-1 text-2xl font-extrabold">Waiting to be checked</h2>
        <p className="mb-3">Open the receipt and check the amount and reference number in your GCash or bank app before approving.</p>
        {pending.length ? <ul className="grid gap-4">{pending.map((p) => (
          <li key={p.id} className="grid gap-4 border-2 border-[#15171c] p-4 md:grid-cols-[1fr_auto]">
            <div>
              <p className="text-xl"><b>{peso(p.amountCentavos)}</b> by {method[p.method]} · ref <b>{p.reference}</b></p>
              <p><Link className="font-bold underline" href={`/admin/shops/${p.tenantId}`}>{p.shop}</Link> · {p.planId} for {p.months} month{p.months > 1 ? "s" : ""} · sent {dateTime.format(p.createdAt)}</p>
              <p className="mt-2"><a className="font-bold underline" href={`/admin/proof/${p.id}`} target="_blank" rel="noreferrer">Open receipt</a></p>
            </div>
            <div className="grid content-start gap-3 md:w-72">
              <ConfirmButton label={`Approve ${peso(p.amountCentavos)}`} ask={`Approve ${peso(p.amountCentavos)} from ${p.shop}? Their plan will be extended by ${p.months} month(s).`} action={approve.bind(null, p.id)} />
              <RejectForm paymentId={p.id} />
            </div>
          </li>))}</ul> : <p className="text-lg">Nothing to check.</p>}
      </section>
      <section><h2 className="mb-2 text-2xl font-extrabold">Approved recently</h2>
        {approved.length ? <ul className="divide-y">{approved.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span><b>{p.shop}</b> · {peso(p.amountCentavos)} · ref {p.reference}</span><span>{p.periodEndsAt && `plan to ${dateTime.format(p.periodEndsAt)}`}</span></li>)}</ul> : <p>None yet.</p>}
      </section>
      {rejected.length > 0 && <section><h2 className="mb-2 text-2xl font-extrabold">Rejected recently</h2>
        <ul className="divide-y">{rejected.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span><b>{p.shop}</b> · {peso(p.amountCentavos)} · ref {p.reference}</span><span>{p.note}</span></li>)}</ul></section>}
    </div>
  );
}
