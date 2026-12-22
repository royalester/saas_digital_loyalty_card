import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CardLive } from "./card-live";
import { loadCard } from "./load";

export const metadata: Metadata = { title: "My card" };
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> };
export default async function CardPage({ params, searchParams }: Props) {
  const [card, { new: fresh }] = await Promise.all([loadCard((await params).id), searchParams]);
  if (!card) notFound();
  return <CardLive initial={card} fresh={fresh === "1"} />;
}
