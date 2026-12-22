"use server";
import { notFound, redirect } from "next/navigation";
import { signInSampleAdmin } from "@/lib/admin-session";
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
