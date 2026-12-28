import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CardLive } from "./card-live";
import { CardPrivacy } from "./card-privacy";
import { CardReview } from "./card-review";
import { ShopDetails } from "@/components/shop/shop-details";
import { getT } from "@/i18n/server";
import { loadCard, loadExtras, loadPrivacy, loadReview } from "./load";

export const metadata: Metadata = { title: "My card" };
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> };
export default async function CardPage({ params, searchParams }: Props) {
  const id = (await params).id;
  const [card, mine, review, extras, t, { new: fresh }] = await Promise.all([loadCard(id), loadPrivacy(id), loadReview(id), loadExtras(id), getT(), searchParams]);
  if (!card || !mine) notFound();
  return (
    <CardLive initial={card} fresh={fresh === "1"} away={extras?.away ? t.shop.public.away(extras.away, extras.shop) : undefined} privacy={<>
      {extras?.info && <ShopDetails info={extras.info} t={t.shop} />}
      {review && (review.open || review.review) && <CardReview open={review.open} id={card.view.id} shop={mine.shop} slug={mine.slug} canReview={review.canReview} review={review.review} />}
      <CardPrivacy id={card.view.id} shop={mine.shop} slug={mine.slug} name={mine.name} phone={mine.phone} offers={mine.offers} />
    </>} />
  );
}
