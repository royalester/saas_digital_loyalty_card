import type { Metadata } from "next";
import type { ReactNode } from "react";
import { brand } from "@/config/brand";
import { requireOwner } from "@/lib/owner-session";
import { signOut } from "../actions";
import { Tabs } from "../ui";

export const metadata: Metadata = { title: "Dashboard" };
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { shop } = await requireOwner();
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
      <header className="flex items-center justify-between gap-4 pt-5">
        <div><p>{brand.name}</p><h1 className="text-3xl font-extrabold leading-tight">{shop.name}</h1></div>
        <form action={signOut}><button className="min-h-11 cursor-pointer font-bold underline">Sign out</button></form>
      </header>
      <div className="mb-7 mt-3 border-b-2"><Tabs /></div>
      <main>{children}</main>
    </div>
  );
}
