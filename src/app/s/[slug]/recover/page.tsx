import { notFound } from "next/navigation";
import { Themed } from "@/components/themed";
import { findShopLook } from "@/modules/tenants/service";
import { getTheme } from "@/themes/registry";
import { toShopView } from "@/themes/view";
import { getT } from "@/i18n/server";
import { RecoverForm } from "./form";

export const metadata = { referrer: "no-referrer" as const, robots: { index: false } };
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ code?: string }> };

/** Opening the link does nothing by itself, so a link preview can't use up the code. */
export default async function RecoverPage({ params, searchParams }: Props) {
  const [shop, { code }] = [await findShopLook((await params).slug), await searchParams];
  if (!shop || !code) notFound();
  const theme = getTheme(shop.themeId);
  const view = toShopView(shop);
  return <Themed themeId={shop.themeId} accent={view.accent}><theme.Join shop={view} rule={(await getT()).customer.join.recoverRule}><RecoverForm slug={shop.slug} code={code} /></theme.Join></Themed>;
}
