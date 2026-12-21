"use client";
import { useEffect, useRef } from "react";

/** Counts up when the balance changes. The real number is always in the page. */
export function Count({ to }: { to: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const from = useRef(to);
  useEffect(() => {
    const start = from.current;
    from.current = to;
    const node = el.current;
    if (!node || start === to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now();
    let id = 0;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 800));
      node.textContent = String(Math.round(start + (to - start) * p));
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(id); node.textContent = String(to); };
  }, [to]);
  return <span ref={el}>{to}</span>;
}
