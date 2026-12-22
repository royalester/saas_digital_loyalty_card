import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/ui/shell";
import { getT } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin-session";
import { overview } from "@/modules/admin/service";
import { adminSignOut, findShop } from "../actions";
import { AdminSearch } from "./admin-search";

export const metadata: Metadata = { title: "Admin" };
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const [t, o] = await Promise.all([getT(), overview()]);
  const n = t.admin.nav;
  const nav = [
    { href: "/admin", label: n.overview, icon: "home", tour: "nav-overview", exact: true },
    { href: "/admin/shops", label: n.shops, icon: "shop", tour: "nav-shops" },
    { href: "/admin/payments", label: n.payments, icon: "receipt", tour: "nav-payments", badge: o.pendingPayments || undefined },
    { href: "/admin/log", label: n.log, icon: "log", tour: "nav-log" },
    { href: "/admin/settings", label: n.settings, icon: "settings", tour: "nav-settings" },
    { href: "/help#admin", label: n.help, icon: "help", tour: "nav-help" },
  ] as const;
  return (
    <AppShell role="admin" home="/admin" place={t.admin.title} nav={[...nav]} main={3} navLabel={n.label} signOut={adminSignOut}
      search={<AdminSearch label={t.admin.find.label} placeholder={t.admin.find.placeholder} find={findShop} />}>
      {children}
    </AppShell>
  );
}
