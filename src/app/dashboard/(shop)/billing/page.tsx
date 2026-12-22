import { Badge } from "@/components/ui/empty";
import { PageHead } from "@/components/ui/shell";
import { dates, getT } from "@/i18n/server";
import { requireOwner } from "@/lib/owner-session";
import { peso } from "@/lib/numbers";
import { acceptsBank, acceptsGcash, billingStatus, MONTH_CHOICES, paymentSettings } from "@/modules/billing/service";
import { GRACE_DAYS, STAMP_GRACE_DAYS } from "@/modules/billing/entitlements";
import { PaymentForm } from "./payment-form";

export default async function Billing() {
  const { tenantId } = await requireOwner();
  const [t, d, b, settings] = await Promise.all([getT(), dates(), billingStatus(tenantId), paymentSettings()]);
  const g = t.owner.billing;
  const planName = b.state === "free" ? "Free" : (b.plans.find((p) => p.id === b.sub?.planId)?.name ?? b.plan.name);
  const end = b.sub?.endsAt ? d.long.format(b.sub.endsAt) : null;
  const [title, sub] = b.state === "trial" ? [g.trial(planName, end ?? ""), g.trialText(STAMP_GRACE_DAYS)] : b.state === "active" ? [g.active(planName, end), g.activeText]
    : b.state === "grace" ? [g.grace(planName, end ?? ""), g.graceText(GRACE_DAYS)] : [g.free, g.freeText(STAMP_GRACE_DAYS)];
  const paid = b.plans.filter((p) => p.priceCentavos > 0);
  const methods = [acceptsGcash(settings) && "gcash", acceptsBank(settings) && "bank"].filter(Boolean) as ("gcash" | "bank")[];
  return (
    <div className="grid gap-9">
      <PageHead title={g.title} text={g.text} />
      <section className={`p-5 ${b.state === "grace" ? "border-2 border-[#a30f1d]" : "bg-[#ffd52e]"}`}><h2 className="text-2xl font-extrabold leading-tight">{title}</h2><p className="mt-1">{sub}</p></section>

      <section><h2 className="mb-3 text-2xl font-extrabold">{g.plans}</h2>
        <ul className="grid gap-3 md:grid-cols-3">{b.plans.map((p) => (
          <li key={p.id} className={`border-2 p-4 ${p.id === b.plan.id ? "border-[#15171c]" : "border-[#b9bcc4]"}`}>
            <b className="text-xl">{p.name}</b>{p.id === b.plan.id && <span className="ml-2"><Badge>{g.current}</Badge></span>}
            <p className="text-3xl font-extrabold">{p.priceCentavos ? <>{peso(p.priceCentavos)}<span className="text-base font-normal">{g.perMonth}</span></> : g.freePrice}</p><p>{g.limits(p.maxMembers, p.maxBranches)}</p>
          </li>))}</ul>
      </section>

      <section className="grid items-start gap-8 md:grid-cols-2">
        <div><h2 className="mb-3 text-2xl font-extrabold">{g.how}</h2>
          {methods.length ? <ol className="list-decimal space-y-2 pl-6">
            <li>{g.send(methods.length > 1 ? g.byBoth : methods[0] === "gcash" ? g.byGcash : g.byBank)}
              <dl className="my-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-2 p-3">
                {acceptsGcash(settings) && <><dt>GCash</dt><dd><b>{settings!.gcashNumber}</b><br />{settings!.gcashName}</dd></>}
                {acceptsBank(settings) && <><dt>Bank</dt><dd><b>{settings!.bankAccountNumber}</b><br />{settings!.bankAccountName}, {settings!.bankName}</dd></>}
              </dl></li>
            <li>{g.screenshot}</li>
            <li>{g.fill}</li>
          </ol> : <p>{g.soon}</p>}
          {settings?.note && <p className="mt-3">{settings.note}</p>}
        </div>
        {methods.length > 0 && (b.pending
          ? <div className="border-2 p-5"><h2 className="text-xl font-extrabold">{g.checking}</h2><p>{g.checkingText(b.pending.reference, d.long.format(b.pending.createdAt))}</p></div>
          : <PaymentForm plans={paid.map((p) => ({ id: p.id, name: p.name, price: p.priceCentavos }))} months={[...MONTH_CHOICES]} methods={methods} defaultPlan={b.sub?.planId && b.sub.planId !== "free" ? b.sub.planId : "starter"} />)}
      </section>

      {b.history.length > 0 && <section><h2 className="mb-2 text-2xl font-extrabold">{g.history}</h2>
        <ul className="divide-y-2 border-y-2">{b.history.map((h) => (
          <li key={h.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
            <span><b>{peso(h.amountCentavos)}</b> {g.historyLine(b.plans.find((p) => p.id === h.planId)?.name ?? h.planId, h.months)}<br />{g.ref(h.reference, d.long.format(h.createdAt))}</span>
            <span className="text-right"><b>{g.status[h.status]}</b><br />{h.status === "approved" && h.periodEndsAt ? g.until(d.long.format(h.periodEndsAt)) : h.note}</span>
          </li>))}</ul>
      </section>}
    </div>
  );
}
