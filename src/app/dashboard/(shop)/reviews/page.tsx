import Link from "next/link";
import { notFound } from "next/navigation";
import { Locked } from "@/components/features/locked";
import { isHidden } from "@/config/features";
import { accessFor } from "@/modules/features/service";
import { Stars } from "@/components/reviews/stars";
import { Empty } from "@/components/ui/empty";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/shell";
import { chip, outline } from "@/components/ui/styles";
import type { ReviewStatus } from "@/db/schema";
import { dates, getT } from "@/i18n/server";
import { requireOwner } from "@/lib/owner-session";
import { reviewsForOwner } from "@/modules/reviews/service";
import { Decide } from "./decide";

const TABS: ReviewStatus[] = ["pending", "approved", "rejected"];
type Props = { searchParams: Promise<{ status?: string }> };

export default async function ReviewsPage({ searchParams }: Props) {
  const owner = await requireOwner();
  const access = (await accessFor(owner.tenantId)).reviews;
  if (isHidden(access)) notFound();
  if (access === "locked") {
    const [t, { counts }] = [await getT(), await reviewsForOwner(owner, "pending")];
    return <div className="grid gap-7"><PageHead title={t.reviews.owner.title} text={t.reviews.owner.text} /><Locked tenantId={owner.tenantId} feature="reviews" kept={counts.pending + counts.approved + counts.rejected > 0} /></div>;
  }
  const wanted = (await searchParams).status;
  const status = TABS.find((s) => s === wanted) ?? "pending";
  const [t, d, { rows, counts }] = await Promise.all([getT(), dates(), reviewsForOwner(owner, status)]);
  const k = t.reviews.owner;
  return (
    <div className="grid gap-7">
      <PageHead title={k.title} text={k.text}
        action={<Link href={`/s/${owner.shop.slug}/reviews`} target="_blank" className={outline}><Icon name="star" />{k.open}</Link>} />
      <nav aria-label={k.title} className="flex flex-wrap gap-2">{TABS.map((s) => (
        <Link key={s} href={s === "pending" ? "/dashboard/reviews" : `/dashboard/reviews?status=${s}`} aria-current={s === status ? "true" : undefined} className={chip(s === status)}>
          {k.tabs[s]} <span className="tabular-nums">({counts[s]})</span>
        </Link>
      ))}</nav>
      {rows.length ? (
        <ul className="grid gap-3" data-testid="owner-reviews">{rows.map((r) => (
          <li key={r.id} className="grid gap-2 border-2 border-[#15171c] p-4">
            <Stars value={r.rating} label={t.reviews.stars(r.rating)} />
            {r.body && <p className="whitespace-pre-line text-lg [overflow-wrap:anywhere]">{r.body}</p>}
            <p className="text-[15px] text-[#4b4f59]">
              <Link href={`/dashboard/customers/${r.membershipId}`} className="font-bold text-[#15171c] underline">{r.displayName}</Link> · {d.day.format(r.updatedAt)}
            </p>
            <Decide id={r.id} show={status !== "approved"} hide={status !== "rejected"} />
          </li>
        ))}</ul>
      ) : <Empty icon="star" title={k.tabs[status]} text={k.empty[status]} />}
      <p className="max-w-prose text-[15px] text-[#4b4f59]">{k.fair}</p>
    </div>
  );
}
