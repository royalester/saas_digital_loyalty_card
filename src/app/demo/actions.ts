"use server";
import { notFound, redirect } from "next/navigation";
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
