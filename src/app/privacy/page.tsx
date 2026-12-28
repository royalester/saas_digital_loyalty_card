import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { legal } from "@/config/brand";
import { getT } from "@/i18n/server";
import { findShop } from "@/modules/tenants/service";

type Props = { searchParams: Promise<{ shop?: string | string[] }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).legal.privacy.title };
}

/** Opened from a shop's join page as /privacy?shop=slug, it also names the shop that is responsible for the card. */
export default async function Privacy({ searchParams }: Props) {
  const [t, { shop: slug }] = await Promise.all([getT(), searchParams]);
  const shop = typeof slug === "string" && slug.length <= 80 ? await findShop(slug) : null;
  return <LegalPage doc={t.legal.privacy} version={legal.noticeVersion} note={shop ? t.legal.page.forShop(shop.name) : undefined} />;
}
