import { icons } from "@/components/ui/icon";

/** Five stars, filled up to the rating. Read aloud as "4 out of 5 stars". */
export function Stars({ value, label, className = "size-5" }: { value: number; label: string; className?: string }) {
  const Star = icons.star;
  return (
    <span role="img" aria-label={label} className="inline-flex gap-0.5 text-[#a86b00]">
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} aria-hidden="true" className={`flex-none ${className}`} strokeWidth={2} fill={i <= Math.round(value) ? "currentColor" : "none"} />)}
    </span>
  );
}
