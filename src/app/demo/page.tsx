import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { templateFor } from "@/config/shop-templates";
import { ensureSamples, samplesAllowed } from "@/modules/tenants/samples";
import { getTheme } from "@/themes/registry";
import { openAdmin, openCounter, openDashboard } from "./actions";

export const metadata: Metadata = { title: "Try it" };

/** Local testing only. Returns "not found" once deployed. */
export default async function DemoPage() {
  await connection();
  if (!samplesAllowed()) notFound();
  const shops = await ensureSamples();
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-4xl font-extrabold">Try Konek+ Rewards</h1>
      <ol className="my-5 list-decimal space-y-1 pl-6 text-lg">
        <li>Open a shop as a customer and join with any 09 number.</li>
        <li>Open the same shop as staff and connect. Staff PIN 1111, manager PIN 2222.</li>
        <li>Find the customer by mobile number, then add a stamp. Watch the customer&apos;s card change.</li>
      </ol>
      <ul className="divide-y-2 border-y-2">
        {shops.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div><h2 className="text-2xl font-extrabold">{s.name}</h2><p>{templateFor(s.shopType).label}, {getTheme(s.themeId).label} theme</p></div>
            <div className="flex flex-wrap gap-2">
              <a className="bg-[#d3202b] px-4 py-3 font-bold text-white" href={`/s/${s.slug}`} target="_blank">Open as customer</a>
              <form action={openCounter.bind(null, s.slug)}><button className="cursor-pointer border-2 px-4 py-2.5 font-bold">Open as staff</button></form>
              <form action={openDashboard.bind(null, s.slug)}><button className="cursor-pointer border-2 px-4 py-2.5 font-bold">Open as owner</button></form>
            </div>
          </li>
        ))}
      </ul>
      <form action={openAdmin} className="mt-6 flex flex-wrap items-center gap-3 border-2 p-4"><span className="flex-1"><b className="text-xl">Konek+ admin panel</b><br />Manage shops, payments and settings. Online, this needs your admin account and an authenticator code.</span><button className="cursor-pointer bg-[#2447b5] px-4 py-3 font-bold text-white">Open admin panel</button></form>
      <p className="mt-4">This page only exists on your computer. Connecting as staff at another shop replaces the current one.</p>
    </main>
  );
}
