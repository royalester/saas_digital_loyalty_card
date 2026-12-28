import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LegalLinks } from "@/components/legal/legal-links";
import { ReviewList, ReviewSummary } from "@/components/reviews/review-list";
import { Icon } from "@/components/ui/icon";
import { LangSwitch } from "@/components/ui/lang-switch";
import { getT, monthYear } from "@/i18n/server";
import { publicReviews } from "@/modules/reviews/service";
import { findShop } from "@/modules/tenants/service";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [shop, t] = await Promise.all([findShop((await params).slug), getT()]);
  return { title: shop ? t.reviews.public.title(shop.name) : undefined };
}

/** A page the owner can share anywhere: every approved review, newest first. */
export default async function ShopReviews({ params, searchParams }: Props) {
  const [shop, { page: raw }] = await Promise.all([findShop((await params).slug), searchParams]);
  if (!shop) notFound();
  const page = Math.min(500, Math.max(0, Number.parseInt(raw ?? "0", 10) || 0));
  const [t, month, data] = await Promise.all([getT(), monthYear(), publicReviews(shop.id, page)]);
  if (!data.open) redirect(`/s/${shop.slug}`);
  const r = t.reviews;
  return (
    <main className="mx-auto grid max-w-2xl gap-7 p-5 pb-16">
      <div className="flex items-center justify-between gap-3">
        <Link href={`/s/${shop.slug}`} className="-ml-1 inline-flex min-h-12 items-center gap-1.5 px-1 font-bold"><Icon name="back" />{r.public.join(shop.name)}</Link><LangSwitch />
      </div>
      <h1 className="text-4xl font-extrabold leading-tight">{r.public.title(shop.name)}</h1>
      <ReviewSummary data={data} t={r} />
      {data.total > 0 && <p className="text-[15px] text-[#4b4f59]">{r.public.note}</p>}
      {data.rows.length > 0 && <ReviewList rows={data.rows} t={r} month={month} />}
      {data.more && <Link href={`/s/${shop.slug}/reviews?page=${page + 1}`} className="inline-flex min-h-12 items-center justify-self-start font-bold underline underline-offset-4">{r.public.more}</Link>}
      <Link href={`/s/${shop.slug}`} className="inline-flex min-h-12 items-center justify-center gap-2 justify-self-start border-2 border-[#15171c] bg-[#15171c] px-5 font-bold text-white"><Icon name="card" />{r.public.join(shop.name)}</Link>
      <LegalLinks className="border-t-2 pt-3" />
    </main>
  );
}
