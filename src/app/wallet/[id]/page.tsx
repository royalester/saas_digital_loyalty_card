import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Themed } from "@/components/themed";
import { CardLive } from "./card-live";
import { loadCard } from "./load";

export const metadata: Metadata = { title: "My card" };
export default async function CardPage({ params }: { params: Promise<{ id: string }> }) {
  const card = await loadCard((await params).id);
  if (!card) notFound();
  const { shop } = card.view;
  return <Themed themeId={shop.themeId} accent={shop.accent}><CardLive initial={card} /></Themed>;
}
