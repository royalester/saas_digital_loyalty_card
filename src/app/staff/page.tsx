import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { tenants } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { currentDevice, currentStaff } from "@/lib/session";
import { listStaff } from "@/modules/staff/service";
import { Counter } from "./counter";
import { SignIn } from "./sign-in";

export const metadata: Metadata = { title: "Staff" };
export default async function StaffPage() {
  const [device, actor] = await Promise.all([currentDevice(), currentStaff()]);
  if (!device) return <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 p-6"><h1 className="text-3xl font-extrabold">Connect this phone first</h1><p className="text-lg">Ask the shop owner for a pairing QR code, then scan it with this phone&apos;s camera.</p></main>;
  const people = await listStaff(device.tenantId);
  const person = people.find((p) => p.id === actor?.staffId);
  const [shop] = await withTenant(device.tenantId, (tx) => tx.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, device.tenantId)));
  if (!person) return <SignIn shop={shop!.name} people={people} />;
  return <Counter shop={shop!.name} person={person} managers={people.filter((p) => p.role === "manager")} />;
}
