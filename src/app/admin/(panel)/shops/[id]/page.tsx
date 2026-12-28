import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ui/dialog";
import { Badge, Notice, Stat } from "@/components/ui/empty";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { chip, outline } from "@/components/ui/styles";
import { templateFor } from "@/config/shop-templates";
import { dates, getT } from "@/i18n/server";
import { peso } from "@/lib/numbers";
import { shopDetail } from "@/modules/admin/service";
import { disconnectDevice, resumeShop, suspendShop, unlockStaff } from "../../../actions";
import { why } from "../../format";
import { FeaturesTab } from "./features-tab";
import { LookupForm, OwnerForm, PlanForm } from "./forms";

const TABS = ["summary", "plan", "features", "team", "support", "log"] as const;
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> };
export default async function ShopPage({ params, searchParams }: Props) {
  const [t, d, det, { tab: rawTab }] = await Promise.all([getT(), dates(), params.then((p) => shopDetail(p.id).catch(() => null)), searchParams]);
  if (!det) notFound();
  const h = t.admin.shop;
  const { shop, sub } = det;
  const tab = TABS.find((x) => x === rawTab) ?? "summary";
  const section = "grid content-start gap-3";
  return (
    <div className="grid gap-7">
      <PageHead title={shop.name} back={{ href: "/admin/shops", label: h.back }}
        text={`${templateFor(shop.shopType).label} · ${t.admin.shops.joined(d.day.format(shop.createdAt))}`}
        action={<div className="flex flex-wrap gap-2">
          {shop.suspendedAt
            ? <ConfirmButton look="solid" tone="normal" icon="play" label={h.resume} title={h.resumeTitle} text={h.resumeText} confirm={h.resume} reasons={[...h.resumeReasons, ""]} reasonLabel={h.why} action={resumeShop.bind(null, shop.id)} />
            : <ConfirmButton look="outline" icon="pause" label={h.pause} title={h.pauseTitle} text={h.pauseText} confirm={h.pause} reasons={[...h.pauseReasons, ""]} reasonLabel={h.why} action={suspendShop.bind(null, shop.id)} />}
          <Link href={`/admin/shops/${shop.id}?tab=plan`} className={outline}><Icon name="plan" />{h.changePlan}</Link>
        </div>} />
      {shop.suspendedAt && <Notice ok={false}>{h.pausedSince(d.dayTime.format(shop.suspendedAt), shop.suspendReason)}</Notice>}
      <nav aria-label={shop.name} className="flex flex-wrap gap-2">{TABS.map((x) => (
        <Link key={x} href={`/admin/shops/${shop.id}?tab=${x}`} aria-current={tab === x ? "page" : undefined} className={`${chip(tab === x)} flex-none`}>{h.tabs[x]}</Link>))}</nav>

      {tab === "summary" && (
        <div className="grid gap-8">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
            <Stat label={h.stats.plan} value={<span className="text-2xl">{t.admin.state[det.state]}{det.state !== "free" && sub ? ` · ${sub.planId}` : ""}</span>} />
            <Stat label={h.stats.ends} value={<span className="text-2xl">{sub?.endsAt && det.state !== "free" ? d.day.format(sub.endsAt) : "–"}</span>} />
            <Stat label={h.stats.customers} value={det.customers} /><Stat label={h.stats.visits} value={det.visits30} />
          </dl>
          <p className="flex flex-wrap gap-2"><a className={outline} href={`/s/${shop.slug}`} target="_blank"><Icon name="qr" />{h.joinPage}</a><a className={outline} href={`/poster/${shop.slug}`} target="_blank"><Icon name="print" />{h.poster}</a></p>
          <section className={section}><h2 className="text-xl font-extrabold">{h.owner}</h2>
            {det.owners.map((o) => <p key={o.userId}><b>{o.email}</b>{o.disabled && <span className="ml-2"><Badge tone="red">{h.disabledMark}</Badge></span>}</p>)}</section>
        </div>
      )}

      {tab === "plan" && (
        <div className="grid gap-9 md:grid-cols-2">
          <section className={section}><h2 className="text-xl font-extrabold">{h.planTitle}</h2><p>{h.planText}</p>
            <PlanForm tenantId={shop.id} plans={det.plans.filter((p) => p.active || p.id === sub?.planId).map((p) => ({ id: p.id, name: p.name }))} planId={sub?.planId ?? "free"} endsOn={sub?.endsAt ? new Date(sub.endsAt.getTime() + 8 * 3_600_000).toISOString().slice(0, 10) : ""} trial={!!sub?.isTrial} />
          </section>
          <section className={section}><h2 className="text-xl font-extrabold">{h.payments}</h2>
            {det.payments.length ? <ul className="divide-y">{det.payments.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span>{peso(p.amountCentavos)} · {p.kind === "addons" ? `${p.items.map((i) => i.name).join(", ")} · ref ${p.reference}` : h.paymentLine([p.planId, ...p.items.filter((i) => i.kind === "addon").map((i) => i.name)].join(" + "), p.months, p.reference)}</span><span><b>{p.status}</b> · {d.day.format(p.createdAt)}</span></li>)}</ul> : <p>{h.noPayments}</p>}
          </section>
        </div>
      )}

      {tab === "features" && <FeaturesTab tenantId={shop.id} />}

      {tab === "team" && (
        <div className="grid gap-9 md:grid-cols-2">
          <section className={section}><h2 className="text-xl font-extrabold">{h.staff}</h2>
            {det.staff.length ? <ul className="divide-y">{det.staff.map((s) => {
              const locked = s.lockedUntil && s.lockedUntil > new Date();
              return <li key={s.id} className="flex items-center justify-between gap-4 py-2"><span><b>{s.name}</b> · {h.roles[s.role]}{locked && <span className="font-bold text-[#a30f1d]"> · {h.locked}</span>}</span>
                {(locked || s.failedAttempts > 0) && <ConfirmButton tone="normal" label={h.unlock} title={h.unlockTitle(s.name)} text={h.unlockText} confirm={h.unlock} action={unlockStaff.bind(null, shop.id, s.id)} />}</li>;
            })}</ul> : <p>{h.noStaff}</p>}
          </section>
          <section className={section}><h2 className="text-xl font-extrabold">{h.phones}</h2>
            {det.devices.length ? <ul className="divide-y">{det.devices.map((v) => <li key={v.id} className="flex items-center justify-between gap-4 py-2"><span><b>{v.name}</b>{v.pairedAt && ` · ${h.since(d.day.format(v.pairedAt))}`}</span>
              <ConfirmButton label={h.disconnect} title={h.disconnectTitle(v.name)} text={h.disconnectText} confirm={h.disconnect} action={disconnectDevice.bind(null, shop.id, v.id)} /></li>)}</ul> : <p>{h.noPhones}</p>}
          </section>
        </div>
      )}

      {tab === "support" && (
        <div className="grid gap-9 md:grid-cols-2">
          <section className={section}><h2 className="text-xl font-extrabold">{h.findCustomer}</h2><p>{h.findText}</p><LookupForm tenantId={shop.id} /></section>
          <section className={section}><h2 className="text-xl font-extrabold">{h.owner}</h2>
            {det.owners.map((o) => <div key={o.userId} className="grid gap-2"><p><b>{o.email}</b>{o.disabled && <span className="ml-2"><Badge tone="red">{h.disabledMark}</Badge></span>}</p><OwnerForm tenantId={shop.id} userId={o.userId} disabled={o.disabled} /></div>)}
          </section>
        </div>
      )}

      {tab === "log" && (
        <section><h2 className="mb-2 text-xl font-extrabold">{h.log}</h2>
          {det.log.length ? <ul className="divide-y">{det.log.map((l) => <li key={l.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span><b>{t.admin.actions[l.action] ?? l.action}</b>{why(l.detail, t.admin.notFound) && <> · {why(l.detail, t.admin.notFound)}</>}</span><span className="text-[#4b4f59]">{d.dayTime.format(l.createdAt)}</span></li>)}</ul> : <p>{h.noLog}</p>}
        </section>
      )}
    </div>
  );
}
