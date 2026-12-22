import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { tenants } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { LangSwitch } from "@/components/ui/lang-switch";
import { getT } from "@/i18n/server";
import { maskPhone } from "@/lib/phone";
import { currentDevice, currentStaff } from "@/lib/session";
import { staffToday } from "@/modules/reports/queries";
import { listStaff } from "@/modules/staff/service";
import { Counter } from "./counter";
import { SignIn } from "./sign-in";

export const metadata: Metadata = { title: "Staff" };
export default async function StaffPage() {
  const [t, device, actor] = await Promise.all([getT(), currentDevice(), currentStaff()]);
  if (!device) return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 p-6">
      <div className="justify-self-end"><LangSwitch /></div>
      <h1 className="text-3xl font-extrabold">{t.staff.connectFirst.title}</h1><p className="text-lg">{t.staff.connectFirst.text}</p>
    </main>
  );
  const people = await listStaff(device.tenantId);
  const person = people.find((p) => p.id === actor?.staffId);
  const [shop] = await withTenant(device.tenantId, (tx) => tx.select({ name: tenants.name, slug: tenants.slug }).from(tenants).where(eq(tenants.id, device.tenantId)));
  if (!person) return <SignIn shop={shop!.name} people={people} />;
  const today = await withTenant(device.tenantId, (tx) => staffToday(tx, device.tenantId, person.id));
  return <Counter shop={shop!.name} slug={shop!.slug} person={person} managers={people.filter((p) => p.role === "manager")}
    today={{ visits: today.visits, recent: today.recent.map((r) => ({ id: r.id, name: r.name, phone: maskPhone(r.phone) })) }} />;
}
