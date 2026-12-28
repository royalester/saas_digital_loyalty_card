import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { legal } from "@/config/brand";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).legal.terms.title };
}

export default async function Terms() {
  const t = await getT();
  return <LegalPage doc={t.legal.terms} version={legal.termsVersion} />;
}
