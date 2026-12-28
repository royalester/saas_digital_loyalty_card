import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Notice } from "@/components/ui/empty";
import { AppShell } from "@/components/ui/shell";
import { getT, dates } from "@/i18n/server";
import { isHidden } from "@/config/features";
import { accessFor } from "@/modules/features/service";
import { requireOwner } from "@/lib/owner-session";
import { planNotice } from "@/modules/billing/service";
import { waitingReviews } from "@/modules/reviews/service";
import { findCustomer, signOut } from "../actions";
import { OwnerSearch } from "./owner-search";

export const metadata: Metadata = { title: "Dashboard" };
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { tenantId, shop } = await requireOwner();
  const [t, d, plan, waiting, access] = await Promise.all([getT(), dates(), planNotice(tenantId), waitingReviews(tenantId), accessFor(tenantId)]);
  const n = t.owner.nav;
  const nav = [
    { href: "/dashboard", label: n.home, icon: "home", tour: "nav-home", exact: true },
    { href: "/dashboard/customers", label: n.customers, icon: "customers", tour: "nav-customers" },
    { href: "/dashboard/rewards", label: n.rewards, icon: "gift", tour: "nav-rewards" },
    { href: "/dashboard/design", label: n.design, icon: "design", tour: "nav-design" },
    { href: "/dashboard/team", label: n.team, icon: "team", tour: "nav-team" },
    ...(isHidden(access.details) ? [] : [{ href: "/dashboard/details", label: t.shop.details.nav, icon: access.details === "locked" ? "lock" : "shop", tour: "nav-details" } as const]),
    ...(isHidden(access.reminders) ? [] : [{ href: "/dashboard/reminders", label: t.shop.reminders.nav, icon: access.reminders === "locked" ? "lock" : "bell", tour: "nav-reminders" } as const]),
    ...(isHidden(access.reviews) ? [] : [{ href: "/dashboard/reviews", label: n.reviews, icon: access.reviews === "locked" ? "lock" : "star", tour: "nav-reviews", badge: waiting ? String(waiting) : undefined } as const]),
    { href: "/dashboard/billing", label: n.plan, icon: "plan", tour: "nav-billing", badge: plan.urgent ? "!" : undefined },
    { href: "/help#owner", label: n.help, icon: "help", tour: "nav-help" },
  ] as const;
  const { stamps } = plan;
  const reminder = shop.suspendedAt ? <Notice ok={false}>{t.owner.paused(shop.suspendReason)}</Notice>
    : stamps.paused ? (
      <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[#a30f1d] bg-white p-4 font-bold">
        <span>{t.owner.stampsPaused(stamps.members, stamps.limit!)}</span>
        <Link href="/dashboard/billing" className="underline">{t.owner.seePlans}</Link>
      </div>
    ) : plan.urgent ? (
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#ffd52e] p-4 font-bold">
        <span>{stamps.pausesAt ? t.owner.stampsPauseOn(stamps.members, stamps.limit!, d.long.format(stamps.pausesAt)) : plan.state === "grace" ? t.owner.graceEnds(d.long.format(plan.graceEnds!)) : t.owner.trialEnds(plan.daysLeft ?? 0, d.long.format(plan.endsAt!))}</span>
        <Link href="/dashboard/billing" className="underline">{t.owner.seePlans}</Link>
      </div>
    ) : null;
  return (
    <AppShell role="owner" home="/dashboard" place={shop.name} nav={[...nav]} main={3} navLabel={n.label} signOut={signOut} banner={reminder}
      search={<OwnerSearch label={t.owner.find.label} placeholder={t.owner.find.placeholder} find={findCustomer} />}>
      {children}
    </AppShell>
  );
}
