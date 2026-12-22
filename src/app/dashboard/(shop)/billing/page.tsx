import { requireOwner } from "@/lib/owner-session";
import { peso } from "@/lib/numbers";
import { acceptsBank, acceptsGcash, billingStatus, MONTH_CHOICES, paymentSettings, type BillingState } from "@/modules/billing/service";
import { GRACE_DAYS } from "@/modules/billing/entitlements";
import { PaymentForm } from "./payment-form";

const day = new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeZone: "Asia/Manila" });
const statusText = { pending: "Being checked", approved: "Approved", rejected: "Not approved" } as const;
const limits = (p: { maxMembers: number | null; maxBranches: number }) => `${p.maxMembers === null ? "Unlimited" : `Up to ${p.maxMembers}`} customers, ${p.maxBranches} branch${p.maxBranches > 1 ? "es" : ""}`;

function headline(state: BillingState, planName: string, endsAt: Date | null) {
  const end = endsAt && day.format(endsAt);
  if (state === "trial") return [`${planName} free trial until ${end}`, "After that, the shop moves to the Free plan unless you pay for a plan below. Existing cards always keep working."];
  if (state === "active") return [`${planName} plan${end ? ` until ${end}` : ""}`, "Pay early to add more months. They're added after your current end date."];
  if (state === "grace") return [`Your ${planName} plan ended on ${end}`, `It keeps working for ${GRACE_DAYS} days after that. Pay below to continue without interruption.`];
  return ["Free plan", "Up to 50 customers. Existing cards keep working if you go over; new customers just can't join until you upgrade."];
}

export default async function Billing() {
  const { tenantId } = await requireOwner();
  const [b, settings] = await Promise.all([billingStatus(tenantId), paymentSettings()]);
  const [title, sub] = headline(b.state, b.state === "free" ? "Free" : (b.plans.find((p) => p.id === b.sub?.planId)?.name ?? b.plan.name), b.sub?.endsAt ?? null);
  const paid = b.plans.filter((p) => p.priceCentavos > 0);
  const methods = [acceptsGcash(settings) && "gcash", acceptsBank(settings) && "bank"].filter(Boolean) as ("gcash" | "bank")[];
  return (
    <div className="grid gap-9">
      <section className={`p-5 ${b.state === "grace" ? "border-2 border-[#a30f1d]" : "bg-[#ffd52e]"}`}><h2 className="text-2xl font-extrabold leading-tight">{title}</h2><p className="mt-1">{sub}</p></section>

      <section><h2 className="mb-3 text-2xl font-extrabold">Plans</h2>
        <ul className="grid gap-3 md:grid-cols-3">{b.plans.map((p) => (
          <li key={p.id} className={`border-2 p-4 ${p.id === b.plan.id ? "border-[#15171c]" : "border-[#b9bcc4]"}`}>
            <b className="text-xl">{p.name}</b>{p.id === b.plan.id && <span className="ml-2 bg-[#15171c] px-2 py-0.5 text-sm font-bold text-white">Current</span>}
            <p className="text-3xl font-extrabold">{p.priceCentavos ? <>{peso(p.priceCentavos)}<span className="text-base font-normal"> / month</span></> : "Free"}</p><p>{limits(p)}</p>
          </li>))}</ul>
      </section>

      <section className="grid items-start gap-8 md:grid-cols-2">
        <div><h2 className="mb-3 text-2xl font-extrabold">How to pay</h2>
          {methods.length ? <ol className="list-decimal space-y-2 pl-6">
            <li>Send the exact amount shown on the form{methods.length > 1 ? " by GCash or bank transfer" : methods[0] === "gcash" ? " by GCash" : " by bank transfer"}:
              <dl className="my-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-2 p-3">
                {acceptsGcash(settings) && <><dt>GCash</dt><dd><b>{settings!.gcashNumber}</b><br />{settings!.gcashName}</dd></>}
                {acceptsBank(settings) && <><dt>Bank</dt><dd><b>{settings!.bankAccountNumber}</b><br />{settings!.bankAccountName}, {settings!.bankName}</dd></>}
              </dl></li>
            <li>Take a screenshot of the receipt that shows the reference number.</li>
            <li>Fill in the form and attach the screenshot.</li>
          </ol> : <p>Online payment details are coming soon. Contact Konek+ to upgrade in the meantime.</p>}
          {settings?.note && <p className="mt-3">{settings.note}</p>}
        </div>
        {methods.length > 0 && (b.pending
          ? <div className="border-2 p-5"><h2 className="text-xl font-extrabold">We&apos;re checking your payment</h2><p>Reference {b.pending.reference}, sent {day.format(b.pending.createdAt)}. You can send another one after this is checked.</p></div>
          : <PaymentForm plans={paid.map((p) => ({ id: p.id, name: p.name, price: p.priceCentavos }))} months={[...MONTH_CHOICES]} methods={methods} defaultPlan={b.sub?.planId && b.sub.planId !== "free" ? b.sub.planId : "starter"} />)}
      </section>

      {b.history.length > 0 && <section><h2 className="mb-2 text-2xl font-extrabold">Payments</h2>
        <ul className="divide-y-2 border-y-2">{b.history.map((h) => (
          <li key={h.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
            <span><b>{peso(h.amountCentavos)}</b> for {b.plans.find((p) => p.id === h.planId)?.name} × {h.months} month{h.months > 1 ? "s" : ""}<br />Ref {h.reference}, {day.format(h.createdAt)}</span>
            <span className="text-right"><b>{statusText[h.status]}</b><br />{h.status === "approved" && h.periodEndsAt ? `Plan until ${day.format(h.periodEndsAt)}` : h.note}</span>
          </li>))}</ul>
      </section>}
    </div>
  );
}
