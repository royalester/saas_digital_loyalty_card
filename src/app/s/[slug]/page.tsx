import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { Themed } from "@/components/themed";
import { LegalLinks } from "@/components/legal/legal-links";
import { LangSwitch } from "@/components/ui/lang-switch";
import { memberships } from "@/db/schema";
import { withTenant, withWallet } from "@/db/with-tenant";
import { currentWallet } from "@/lib/session";
import { getActiveProgram } from "@/modules/programs/queries";
import { findShop } from "@/modules/tenants/service";
import { getTheme } from "@/themes/registry";
import { ruleText, toShopView } from "@/themes/view";
import { JoinForm } from "./join-form";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await findShop((await params).slug))?.name };
}

export default async function JoinPage({ params }: Props) {
  const shop = await findShop((await params).slug);
  if (!shop) notFound();
  const wallet = await currentWallet();
  if (wallet) {
    const [mine] = await withWallet(wallet, (tx) => tx.select({ id: memberships.id }).from(memberships).where(and(eq(memberships.tenantId, shop.id), eq(memberships.walletId, wallet))));
    if (mine) redirect(`/wallet/${mine.id}`);
  }
  const { config } = await withTenant(shop.id, (tx) => getActiveProgram(tx, shop.id));
  const theme = getTheme(shop.themeId);
  const view = toShopView(shop);
  const { privacy, ...text } = theme.joinText;
  return (
    <Themed themeId={shop.themeId} accent={view.accent} top={<div className="app flex justify-end border-b-2 border-[#15171c] px-2"><LangSwitch /></div>}
      below={<div className="app px-4 pb-10 pt-4"><LegalLinks className="justify-center text-[15px]" /></div>}>
      <theme.Join shop={view} rule={ruleText(config)}><JoinForm slug={shop.slug} text={text} privacy={privacy(shop.name)} /></theme.Join>
    </Themed>
  );
}
