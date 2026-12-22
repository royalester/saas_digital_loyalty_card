import Link from "next/link";
import { notFound } from "next/navigation";
import { templateFor } from "@/config/shop-templates";
import { peso } from "@/lib/numbers";
import { shopDetail } from "@/modules/admin/service";
import { ConfirmButton } from "../../../../dashboard/ui";
import { disconnectDevice, unlockStaff } from "../../../actions";
import { actionLabel, date, dateTime, stateLabel, why } from "../../format";
import { LookupForm, OwnerForm, PlanForm, SuspendForm } from "./forms";

type Props = { params: Promise<{ id: string }> };
export default async function ShopPage({ params }: Props) {
  const d = await shopDetail((await params).id).catch(() => null);
  if (!d) notFound();
  const { shop, sub } = d;
  const section = "grid content-start gap-3 border-t-2 pt-5";
  return (
    <div className="grid gap-9">
      <div>
        <p><Link className="underline" href="/admin/shops">All shops</Link></p>
        <h2 className="text-3xl font-extrabold">{shop.name}{shop.suspendedAt && <span className="ml-3 bg-[#a30f1d] px-2 py-1 align-middle text-base font-bold text-white">Paused</span>}</h2>
        <p>{templateFor(shop.shopType).label} · joined {date.format(shop.createdAt)} · <a className="underline" href={`/s/${shop.slug}`} target="_blank">join page</a> · <a className="underline" href={`/poster/${shop.slug}`} target="_blank">poster</a></p>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
        {([["Plan", `${stateLabel[d.state]}${d.state !== "free" && sub ? ` · ${sub.planId}` : ""}`], ["Plan ends", sub?.endsAt && d.state !== "free" ? date.format(sub.endsAt) : "-"], ["Customers", d.customers], ["Visits, last 30 days", d.visits30]] as const)
          .map(([k, v]) => <div key={k} className="flex flex-col-reverse justify-end"><dt>{k}</dt><dd className="text-2xl font-extrabold">{v}</dd></div>)}
      </dl>

      <div className="grid gap-9 md:grid-cols-2">
        <section className={section}><h3 className="text-xl font-extrabold">Plan</h3>
          <p>Normally changed by approving a payment. Use this for corrections, such as a longer trial.</p>
          <PlanForm tenantId={shop.id} plans={d.plans.map((p) => ({ id: p.id, name: p.name }))} planId={sub?.planId ?? "free"} endsOn={sub?.endsAt ? new Date(sub.endsAt.getTime() + 8 * 3_600_000).toISOString().slice(0, 10) : ""} trial={!!sub?.isTrial} />
        </section>
        <section className={section}><h3 className="text-xl font-extrabold">{shop.suspendedAt ? "Paused" : "Pause shop"}</h3>
          {shop.suspendedAt ? <p>Since {dateTime.format(shop.suspendedAt)}: {shop.suspendReason}</p> : <p>Staff can&apos;t add stamps and new customers can&apos;t join. Customers can still see their cards. Use for unpaid bills or misuse.</p>}
          <SuspendForm tenantId={shop.id} suspended={!!shop.suspendedAt} />
        </section>

        <section className={section}><h3 className="text-xl font-extrabold">Owner account</h3>
          {d.owners.map((o) => <div key={o.userId} className="grid gap-2"><p><b>{o.email}</b>{o.disabled && <span className="ml-2 font-bold text-[#a30f1d]">Disabled</span>}</p><OwnerForm tenantId={shop.id} userId={o.userId} disabled={o.disabled} /></div>)}
        </section>
        <section className={section}><h3 className="text-xl font-extrabold">Find a customer</h3>
          <p>For a support request only. You need their exact number, and the lookup is saved in the admin log with your reason.</p>
          <LookupForm tenantId={shop.id} />
        </section>

        <section className={section}><h3 className="text-xl font-extrabold">Staff</h3>
          {d.staff.length ? <ul className="divide-y">{d.staff.map((s) => {
            const locked = s.lockedUntil && s.lockedUntil > new Date();
            return <li key={s.id} className="flex items-center justify-between gap-4 py-2"><span><b>{s.name}</b> · {s.role}{locked && <span className="font-bold text-[#a30f1d]"> · locked</span>}</span>
              {(locked || s.failedAttempts > 0) && <ConfirmButton label="Unlock" ask={`Unlock ${s.name}'s PIN?`} action={unlockStaff.bind(null, shop.id, s.id)} />}</li>;
          })}</ul> : <p>No staff yet.</p>}
        </section>
        <section className={section}><h3 className="text-xl font-extrabold">Connected phones</h3>
          {d.devices.length ? <ul className="divide-y">{d.devices.map((v) => <li key={v.id} className="flex items-center justify-between gap-4 py-2"><span><b>{v.name}</b>{v.pairedAt && ` · since ${date.format(v.pairedAt)}`}</span>
            <ConfirmButton label="Disconnect" ask={`Disconnect ${v.name}? Staff will need to connect it again.`} action={disconnectDevice.bind(null, shop.id, v.id)} /></li>)}</ul> : <p>No phones connected.</p>}
        </section>
      </div>

      <section><h3 className="mb-2 text-xl font-extrabold">Payments</h3>
        {d.payments.length ? <ul className="divide-y">{d.payments.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span>{peso(p.amountCentavos)} · {p.planId} × {p.months} · ref {p.reference}</span><span><b>{p.status}</b> · {date.format(p.createdAt)}</span></li>)}</ul> : <p>No payments yet.</p>}
      </section>
      <section><h3 className="mb-2 text-xl font-extrabold">Admin log for this shop</h3>
        {d.log.length ? <ul className="divide-y">{d.log.map((l) => <li key={l.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span><b>{actionLabel[l.action] ?? l.action}</b>{why(l.detail) && <> · {why(l.detail)}</>}</span><span>{dateTime.format(l.createdAt)}</span></li>)}</ul> : <p>No admin actions yet.</p>}
      </section>
    </div>
  );
}
