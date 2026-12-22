"use server";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { signInSampleAdmin } from "@/lib/admin-session";
import { saveWallet } from "@/lib/session";
import { fillSampleActivity, sampleCustomerSession } from "@/modules/tenants/sample-activity";
import { signInSampleOwner } from "@/lib/owner-session";
import { ensureSamples, samplePairingPath, samplesAllowed } from "@/modules/tenants/samples";

export async function openCounter(slug: string) {
  if (!samplesAllowed()) notFound();
  redirect(await samplePairingPath(slug));
}
export async function openDashboard(slug: string) {
  if (!samplesAllowed()) notFound();
  const shop = (await ensureSamples()).find((s) => s.slug === slug);
  if (!shop) notFound();
  await signInSampleOwner(shop.id);
  redirect("/dashboard");
}
export async function openAdmin() {
  if (!samplesAllowed()) notFound();
  await ensureSamples();
  await signInSampleAdmin();
  redirect("/admin");
}
export async function addSampleActivity() {
  if (!samplesAllowed()) notFound();
  await fillSampleActivity();
  revalidatePath("/demo");
}
export async function openSampleCustomer() {
  if (!samplesAllowed()) notFound();
  await fillSampleActivity();
  const token = await sampleCustomerSession();
  if (token) await saveWallet(token);
  redirect("/wallet");
}
