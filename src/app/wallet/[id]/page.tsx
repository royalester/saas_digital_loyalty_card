import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CardLive } from "./card-live";
import { CardPrivacy } from "./card-privacy";
import { loadCard, loadPrivacy } from "./load";

export const metadata: Metadata = { title: "My card" };
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> };
export default async function CardPage({ params, searchParams }: Props) {
  const id = (await params).id;
  const [card, mine, { new: fresh }] = await Promise.all([loadCard(id), loadPrivacy(id), searchParams]);
  if (!card || !mine) notFound();
  return <CardLive initial={card} fresh={fresh === "1"} privacy={<CardPrivacy id={card.view.id} shop={mine.shop} slug={mine.slug} name={mine.name} phone={mine.phone} offers={mine.offers} />} />;
}
