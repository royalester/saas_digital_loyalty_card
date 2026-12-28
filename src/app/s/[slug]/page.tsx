import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { Themed } from "@/components/themed";
import { LegalLinks } from "@/components/legal/legal-links";
import { ReviewList, ReviewSummary } from "@/components/reviews/review-list";
import { LangSwitch } from "@/components/ui/lang-switch";
import { memberships } from "@/db/schema";
import { withTenant, withWallet } from "@/db/with-tenant";
import { getT, monthYear } from "@/i18n/server";
import { currentWallet } from "@/lib/session";
import { getActiveProgram } from "@/modules/programs/queries";
import { publicReviews } from "@/modules/reviews/service";
import { findShop, findShopLook } from "@/modules/tenants/service";
import { getTheme } from "@/themes/registry";
import { ShopDetails } from "@/components/shop/shop-details";
import { publicInfo } from "@/modules/tenants/info";
import { ruleText, toShopView } from "@/themes/view";
import { JoinForm } from "./join-form";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await findShop((await params).slug))?.name };
}

export default async function JoinPage({ params }: Props) {
  const shop = await findShopLook((await params).slug);
  if (!shop) notFound();
  const wallet = await currentWallet();
  if (wallet) {
    const [mine] = await withWallet(wallet, (tx) => tx.select({ id: memberships.id }).from(memberships).where(and(eq(memberships.tenantId, shop.id), eq(memberships.walletId, wallet))));
    if (mine) redirect(`/wallet/${mine.id}`);
  }
  const [{ config }, reviews, t, month, info] = await Promise.all([withTenant(shop.id, (tx) => getActiveProgram(tx, shop.id)), publicReviews(shop.id, 0, 3), getT(), monthYear(), publicInfo(shop.id)]);
  const r = t.reviews;
  const theme = getTheme(shop.themeId);
  const view = toShopView(shop);
  const { privacy, ...text } = theme.joinText;
  return (
    <Themed themeId={shop.themeId} accent={view.accent} top={<div className="app flex justify-end border-b-2 border-[#15171c] px-2"><LangSwitch /></div>}
      below={<div className="app grid gap-6 px-4 pb-10 pt-6">
        {info && <ShopDetails info={info} t={t.shop} />}
        {reviews.total > 0 && (
          // Strangers deciding whether to join see what regulars think first.
          <section aria-labelledby="reviews" className="grid gap-3" data-testid="join-reviews">
            <h2 id="reviews" className="text-2xl font-extrabold">{r.public.heading}</h2>
            <ReviewSummary data={reviews} t={r} bars={false} />
            <ReviewList rows={reviews.rows} t={r} month={month} />
            <a href={`/s/${shop.slug}/reviews`} className="inline-flex min-h-12 items-center font-bold underline underline-offset-4">{r.public.seeAll(reviews.total)}</a>
            <p className="text-[15px] text-[#4b4f59]">{r.public.note}</p>
          </section>
        )}
        <LegalLinks className="justify-center text-[15px]" />
      </div>}>
      <theme.Join shop={view} rule={ruleText(config)}><JoinForm slug={shop.slug} text={text} privacy={privacy(shop.name)} /></theme.Join>
    </Themed>
  );
}
