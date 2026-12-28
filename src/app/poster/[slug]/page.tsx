import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Qr } from "@/components/qr";
import { Themed } from "@/components/themed";
import { withTenant } from "@/db/with-tenant";
import { getActiveProgram, listRewards } from "@/modules/programs/queries";
import { unitName } from "@/modules/programs/schema";
import { findShopLook } from "@/modules/tenants/service";
import { getTheme } from "@/themes/registry";
import { toShopView } from "@/themes/view";
import { PrintButton } from "./print";

export const metadata: Metadata = { title: "Counter poster" };
export default async function Poster({ params }: { params: Promise<{ slug: string }> }) {
  const shop = await findShopLook((await params).slug);
  if (!shop) notFound();
  const { config, reward } = await withTenant(shop.id, async (tx) => ({ config: (await getActiveProgram(tx, shop.id)).config, reward: (await listRewards(tx, shop.id))[0] }));
  // A printed code lasts for years, so it uses the configured address, not whichever one was opened.
  const base = process.env.APP_URL || `https://${(await headers()).get("host")}`;
  const view = toShopView(shop);
  const theme = getTheme(shop.themeId);
  const cost = reward?.cost ?? 10;
  return (
    <main className="poster-page">
      <div className="no-print mx-auto max-w-md p-4"><PrintButton />
        {base.includes("localhost") && <p className="mt-3 border-2 p-3"><b>Don&apos;t print this one yet.</b> Its QR code only works on this computer until the app is online.</p>}</div>
      <Themed as="div" themeId={shop.themeId} accent={view.accent}>
        <theme.Poster shop={view} offer={[`${cost} ${unitName(config.type, cost)} =`, reward?.name ?? "a free reward"]} qr={<Qr value={`${base}/s/${shop.slug}`} label={`Join ${shop.name}`} />} />
      </Themed>
    </main>
  );
}
