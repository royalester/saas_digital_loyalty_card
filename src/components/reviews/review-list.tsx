import type { Dict } from "@/i18n";
import type { PublicReviews } from "@/modules/reviews/service";
import { Stars } from "./stars";

type T = Dict["reviews"];

/** The average, and how many reviews gave each number of stars. */
export function ReviewSummary({ data, t, bars = true }: { data: PublicReviews; t: T; bars?: boolean }) {
  if (!data.total || data.average === null) return <p className="text-lg">{t.public.none}</p>;
  const top = Math.max(...data.stars.map((s) => s.n), 1);
  return (
    <div className="grid gap-3">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="text-4xl font-extrabold tabular-nums">{data.average.toFixed(1)}</span>
        <span className="grid"><Stars value={data.average} label={t.stars(data.average)} className="size-6" /><span className="text-[15px]">{t.public.summary(data.average, data.total)}</span></span></p>
      {bars && <ul className="grid gap-1">{data.stars.map((s) => (
        <li key={s.stars} className="flex items-center gap-2 text-[15px]" aria-label={t.public.bar(s.stars, s.n)}>
          <span aria-hidden="true" className="w-4 text-right font-bold tabular-nums">{s.stars}</span>
          <span aria-hidden="true" className="h-3 flex-1 border-2 border-[#15171c] bg-white"><span className="block h-full bg-[#a86b00]" style={{ width: `${(s.n / top) * 100}%` }} /></span>
          <span aria-hidden="true" className="w-8 tabular-nums">{s.n}</span>
        </li>
      ))}</ul>}
    </div>
  );
}

export function ReviewList({ rows, t, month }: { rows: PublicReviews["rows"]; t: T; month: Intl.DateTimeFormat }) {
  return (
    <ul className="grid gap-3" data-testid="reviews">{rows.map((r) => (
      <li key={r.id} className="grid gap-1.5 border-2 border-[#d9dbe0] bg-white p-4 text-[#15171c]">
        <Stars value={r.rating} label={t.stars(r.rating)} />
        {r.body && <p className="whitespace-pre-line text-lg [overflow-wrap:anywhere]">{r.body}</p>}
        <p className="text-[15px] text-[#4b4f59]"><b className="text-[#15171c]">{r.displayName}</b> · {t.public.verified} · {month.format(r.at)}</p>
      </li>
    ))}</ul>
  );
}
