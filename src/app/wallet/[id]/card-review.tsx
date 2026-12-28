"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Stars } from "@/components/reviews/stars";
import { ConfirmButton } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/empty";
import { icons } from "@/components/ui/icon";
import { field, outline, quiet, solid } from "@/components/ui/styles";
import { useToast } from "@/components/ui/toast";
import type { ReviewStatus } from "@/db/schema";
import { useT } from "@/i18n/client";
import { deleteReview, saveReview } from "../actions";

const MAX = 500;
type Review = { rating: number; body: string; status: ReviewStatus; displayName: string };
type Props = { id: string; shop: string; slug: string; open: boolean; canReview: boolean; review: Review | null };

/** "Rate your visit": open only after a real visit. Each save waits for the shop's approval again. */
export function CardReview({ id, shop, slug, open, canReview, review }: Props) {
  const t = useT();
  const r = t.reviews.card;
  const router = useRouter();
  const toast = useToast();
  const hint = useId();
  const [editing, setEditing] = useState(!review);
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [body, setBody] = useState(review?.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const Star = icons.star;

  const send = () => start(async () => {
    setError(null);
    try {
      const res = await saveReview(id, { rating, body });
      if (!res.ok) return setError(res.message);
      toast(res.data);
      setEditing(false);
      router.refresh();
    } catch {
      setError(t.common.noConnection);
    }
  });

  return (
    <section aria-labelledby="my-review" className="grid gap-3 border-t-2 pt-6" data-testid="card-review">
      <h2 id="my-review" className="text-2xl font-extrabold">{r.title}</h2>
      {!canReview && !review ? <p>{r.notYet}</p> : review && !editing ? (
        <div className="grid gap-2 border-2 border-[#15171c] bg-white p-3">
          <Stars value={review.rating} label={t.reviews.stars(review.rating)} />
          {review.body && <p className="whitespace-pre-line [overflow-wrap:anywhere]">{review.body}</p>}
          <p className="text-[15px] text-[#4b4f59]">{r.as(review.displayName)}</p>
          {open && <p className="font-bold" data-testid="review-status">{r.status[review.status]}</p>}
          <div className="flex flex-wrap items-center gap-x-3">
            {open && <button type="button" className={outline} onClick={() => { setRating(review.rating); setBody(review.body); setEditing(true); }}>{r.edit}</button>}
            <ConfirmButton label={r.remove} title={r.removeTitle} text={r.removeText} confirm={r.remove} action={deleteReview.bind(null, id)} onDone={() => { setRating(0); setBody(""); setEditing(true); router.refresh(); }} />
          </div>
        </div>
      ) : (
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <p>{r.text(shop)}</p>
          <fieldset className="grid gap-1">
            <legend className="mb-1 font-bold">{r.rating}</legend>
            <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="grid size-12 cursor-pointer place-content-center text-[#a86b00] has-focus-visible:outline-3 has-focus-visible:outline-[#15171c]">
                <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" required />
                <Star aria-hidden="true" className="size-9" strokeWidth={2} fill={n <= rating ? "currentColor" : "none"} />
                <span className="sr-only">{r.star(n)}</span>
              </label>
            ))}</div>
          </fieldset>
          <label className="font-bold">{r.body}
            <textarea name="body" value={body} maxLength={MAX} rows={3} onChange={(e) => setBody(e.target.value)} aria-describedby={hint} className={`${field} py-2`} />
          </label>
          <p id={hint} className="text-[15px] text-[#4b4f59]">{r.bodyHint(MAX)}</p>
          {error && <Notice ok={false}>{error}</Notice>}
          <div className="flex flex-wrap gap-2">
            <button className={solid} disabled={busy || !rating} data-testid="send-review">{busy ? t.common.working : review ? r.update : r.send}</button>
            {review && <button type="button" className={outline} onClick={() => setEditing(false)}>{r.cancel}</button>}
          </div>
        </form>
      )}
      {open && <Link href={`/s/${slug}/reviews`} className={`${quiet} justify-self-start`}>{t.reviews.public.title(shop)}</Link>}
    </section>
  );
}
