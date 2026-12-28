import { isOn } from "@/config/features";
import { featureText } from "@/modules/features/service";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/empty";
import { PageHead } from "@/components/ui/shell";
import { dates, getLang, getT } from "@/i18n/server";
import { requireOwner } from "@/lib/owner-session";
import { peso } from "@/lib/numbers";
import { acceptsBank, acceptsGcash, billingStatus, MONTH_CHOICES, paymentSettings } from "@/modules/billing/service";
import { GRACE_DAYS, STAMP_GRACE_DAYS } from "@/modules/billing/entitlements";
import { PaymentForm } from "./payment-form";

export default async function Billing() {
  const { tenantId } = await requireOwner();
  const [t, lang, d, b, settings] = await Promise.all([getT(), getLang(), dates(), billingStatus(tenantId), paymentSettings()]);
  const f = t.features.owner;
  const names = Object.fromEntries(b.features.map((x) => [x.key, featureText(t, lang, x.key, x.copy).name]));
  // Without a limit on Free, there's nothing to warn about.
  const freeMax = b.stampLimit;
  const g = t.owner.billing;
  const planName = b.state === "free" ? "Free" : (b.plans.find((p) => p.id === b.sub?.planId)?.name ?? b.plan.name);
  const end = b.sub?.endsAt ? d.long.format(b.sub.endsAt) : null;
  const [title, sub] = b.state === "trial" ? [g.trial(planName, end ?? ""), freeMax === null ? "" : g.trialText(STAMP_GRACE_DAYS, freeMax)] : b.state === "active" ? [g.active(planName, end), g.activeText]
    : b.state === "grace" ? [g.grace(planName, end ?? ""), g.graceText(GRACE_DAYS)] : [g.free, freeMax === null ? "" : g.freeText(STAMP_GRACE_DAYS, freeMax)];
  const paid = b.plans.filter((p) => p.active && p.priceCentavos > 0);
  const addons = b.features.filter((x) => x.sellable).map((x) => ({ key: x.key, name: names[x.key]!, price: x.priceCentavos }));
  const mine = b.held.filter((h) => b.access[h.key] === "addon");
  const methods = [acceptsGcash(settings) && "gcash", acceptsBank(settings) && "bank"].filter(Boolean) as ("gcash" | "bank")[];
  return (
    <div className="grid gap-9">
      <PageHead title={g.title} text={g.text} />
      <section className={`p-5 ${b.state === "grace" ? "border-2 border-[#a30f1d]" : "bg-[#ffd52e]"}`}><h2 className="text-2xl font-extrabold leading-tight">{title}</h2><p className="mt-1">{sub}</p>
        {mine.length > 0 && <p className="mt-2"><b>{f.yourAddons}:</b> {mine.map((h) => `${names[h.key]} (${h.endsAt ? f.addonUntil(d.long.format(h.endsAt)) : f.addonWithPlan})`).join(", ")}</p>}</section>

      <section><h2 className="mb-3 text-2xl font-extrabold">{g.plans}</h2>
        <ul className="grid gap-3 md:grid-cols-3">{b.plans.map((p) => (
          <li key={p.id} className={`border-2 p-4 ${p.id === b.plan.id ? "border-[#15171c]" : "border-[#b9bcc4]"}`}>
            <b className="text-xl">{p.name}</b>{p.id === b.plan.id && <span className="ml-2"><Badge>{g.current}</Badge></span>}
            <p className="text-3xl font-extrabold">{p.priceCentavos ? <>{peso(p.priceCentavos)}<span className="text-base font-normal">{g.perMonth}</span></> : g.freePrice}</p><ul className="mt-2 grid gap-1.5">{[f.customers(p.maxMembers), f.staff(p.maxStaff), ...t.features.core, ...p.features.map((k) => names[k]!)].map((x) => (
              <li key={x} className="flex items-start gap-2"><Icon name="check" className="mt-0.5 size-5 text-[#0d6b37]" /><span>{x}</span></li>))}
              {b.features.filter((x) => !p.features.includes(x.key) && !(p.id === b.plan.id && isOn(b.access[x.key]))).map((x) => (
                <li key={x.key} className="flex items-start gap-2 text-[#4b4f59]"><Icon name="lock" className="mt-0.5 size-5" /><span><span className="sr-only">{f.notIncluded} </span>{names[x.key]}{x.sellable && p.priceCentavos > 0 && ` (${f.addonTag(peso(x.priceCentavos))})`}</span></li>))}</ul>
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
          : <PaymentForm plans={paid.map((p) => ({ id: p.id, name: p.name, price: p.priceCentavos, features: p.features }))} addons={addons} current={b.daysLeft > 0 ? { planId: b.plan.id, features: b.plans.find((p) => p.id === b.plan.id)?.features ?? [], daysLeft: b.daysLeft, covered: b.covered } : null} renewing={b.held.filter((h) => !h.endsAt).map((h) => h.key)} months={[...MONTH_CHOICES]} methods={methods} defaultPlan={paid.find((p) => p.id === b.sub?.planId)?.id ?? paid[0]?.id ?? ""} />)}
      </section>

      {b.history.length > 0 && <section><h2 className="mb-2 text-2xl font-extrabold">{g.history}</h2>
        <ul className="divide-y-2 border-y-2">{b.history.map((h) => (
          <li key={h.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
            <span><b>{peso(h.amountCentavos)}</b> {h.kind === "addons" ? f.historyAddons(h.items.map((i) => names[i.key] ?? i.name).join(", ")) : g.historyLine([h.items.find((i) => i.kind === "plan")?.name ?? b.plans.find((p) => p.id === h.planId)?.name ?? h.planId, ...h.items.filter((i) => i.kind === "addon").map((i) => names[i.key] ?? i.name)].join(" + "), h.months)}<br />{g.ref(h.reference, d.long.format(h.createdAt))}</span>
            <span className="text-right"><b>{g.status[h.status]}</b><br />{h.status === "approved" && h.periodEndsAt ? g.until(d.long.format(h.periodEndsAt)) : h.note}</span>
          </li>))}</ul>
      </section>}
    </div>
  );
}
