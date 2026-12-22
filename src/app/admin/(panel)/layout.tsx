import type { Metadata } from "next";
import type { ReactNode } from "react";
import { brand } from "@/config/brand";
import { requireAdmin } from "@/lib/admin-session";
import { adminSignOut } from "../actions";
import { AdminTabs } from "./tabs";

export const metadata: Metadata = { title: "Admin" };
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const a = await requireAdmin();
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between gap-4 pt-5">
        <div><p>{brand.name}</p><h1 className="text-3xl font-extrabold leading-tight">Admin</h1></div>
        <form action={adminSignOut} className="text-right"><span className="block text-[15px]">{a.email}</span><button className="min-h-11 cursor-pointer font-bold underline">Sign out</button></form>
      </header>
      <div className="mb-7 mt-3 border-b-2"><AdminTabs /></div>
      <main>{children}</main>
    </div>
  );
}
