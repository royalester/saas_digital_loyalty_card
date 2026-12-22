"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [["/admin", "Overview"], ["/admin/shops", "Shops"], ["/admin/payments", "Payments"], ["/admin/settings", "Settings"]] as const;
export function AdminTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex overflow-x-auto">
      {tabs.map(([to, label]) => {
        const here = to === "/admin" ? path === to : path.startsWith(to);
        return <Link key={to} href={to} aria-current={here ? "page" : undefined} className={`flex-none border-b-4 px-4 py-3 font-bold ${here ? "border-[#2447b5]" : "border-transparent"}`}>{label}</Link>;
      })}
    </nav>
  );
}
