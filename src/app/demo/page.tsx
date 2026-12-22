import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { templateFor } from "@/config/shop-templates";
import { sampleActivityFilled } from "@/modules/tenants/sample-activity";
import { ensureSamples, samplesAllowed } from "@/modules/tenants/samples";
import { getTheme } from "@/themes/registry";
import { addSampleActivity, openAdmin, openCounter, openDashboard, openSampleCustomer } from "./actions";

export const metadata: Metadata = { title: "Try it" };
const button = "cursor-pointer border-2 border-[#15171c] px-4 py-2.5 font-bold";

/** Local testing only. Returns "not found" once deployed. */
export default async function DemoPage() {
  await connection();
  if (!samplesAllowed()) notFound();
  const [shops, filled] = await Promise.all([ensureSamples(), sampleActivityFilled()]);
  return (
    <main className="mx-auto grid max-w-3xl gap-8 p-6">
      <div><h1 className="text-4xl font-extrabold">Try Konek+ Rewards</h1><p className="mt-2 text-lg">Three sample shops that only exist on this computer. Open each view in its own browser tab.</p></div>

      <section className={`grid gap-3 p-5 ${filled ? "border-2" : "bg-[#ffd52e]"}`}>
        <h2 className="text-2xl font-extrabold">{filled ? "Sample activity is loaded" : "Step 1: load sample activity"}</h2>
        <p>{filled
          ? "Each shop has 30 made-up customers with two months of visits and rewards. Labada Express has a payment waiting for the admin, and Salon Amihan is on a paid plan."
          : "Adds 30 made-up customers to each shop, with two months of visits, claimed rewards, regulars and customers who stopped coming, plus payments for the admin panel. Takes a few seconds."}</p>
        {!filled && <form action={addSampleActivity}><button className="cursor-pointer bg-[#15171c] px-5 py-3 font-bold text-white">Load sample activity</button></form>}
      </section>

      <section className="grid gap-3"><h2 className="text-2xl font-extrabold">Shop owner and staff</h2>
        <p><b>Owner</b> sees the dashboard: visits, customers who went quiet, rewards, card design, team and plan. <b>Staff</b> connect the counter phone, pick their name and enter a PIN (staff <b>1111</b>, manager <b>2222</b>), then scan the customer&apos;s QR or search by name or the last 4 digits, such as <b>0003</b>.</p>
        <ul className="divide-y-2 border-y-2">{shops.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div><h3 className="text-2xl font-extrabold">{s.name}</h3><p>{templateFor(s.shopType).label}, {getTheme(s.themeId).label} design</p></div>
            <div className="flex flex-wrap gap-2">
              <form action={openDashboard.bind(null, s.slug)}><button className={button}>Open as owner</button></form>
              <form action={openCounter.bind(null, s.slug)}><button className={button}>Open as staff</button></form>
              <a className="bg-[#d3202b] px-4 py-3 font-bold text-white" href={`/s/${s.slug}`} target="_blank">Open as customer</a>
            </div>
          </li>))}</ul>
        <p className="text-[15px]">&quot;Open as customer&quot; shows the join page a new customer sees after scanning the poster. Connecting as staff at another shop replaces the current one.</p>
      </section>

      <section className="grid gap-3 border-2 p-5"><h2 className="text-2xl font-extrabold">Customer</h2>
        <p>See the cards of <b>Ana Reyes</b> (0917 800 0001), a regular at all three shops. Tip: open it on a phone-sized window.</p>
        <form action={openSampleCustomer}><button className="cursor-pointer bg-[#d3202b] px-4 py-3 font-bold text-white">Open Ana&apos;s cards</button></form>
      </section>

      <section className="grid gap-3 border-2 p-5"><h2 className="text-2xl font-extrabold">Konek+ admin (you)</h2>
        <p>All shops, payments to approve, pausing a shop, helping staff, and the admin log. Online, this needs your admin account and an authenticator code.</p>
        <form action={openAdmin}><button className="cursor-pointer bg-[#2447b5] px-4 py-3 font-bold text-white">Open admin panel</button></form>
      </section>
    </main>
  );
}
