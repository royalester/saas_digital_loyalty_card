"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { outline, solid } from "../ui/styles";
import { stops, tourKey, type Role } from "./steps";

const visible = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
};
function find(names: string[]) {
  // A stop is a data-tour name, or a CSS selector for parts a design draws itself.
  for (const n of names) for (const el of document.querySelectorAll(/^[.#]/.test(n) ? n : `[data-tour="${n}"]`)) if (visible(el)) return el;
  return null;
}

/** Step-by-step guide over the real screen. Starts by itself the first time, and again from Help. */
export function Tour({ role, auto = true }: { role: Role; auto?: boolean }) {
  const t = useT();
  const steps = t.tour[role];
  const [i, setI] = useState<number | null>(null);
  const [box, setBox] = useState<DOMRect | null>(null);
  const next = useRef<HTMLButtonElement>(null);

  const finish = useCallback(() => {
    localStorage.setItem(tourKey(role), "done");
    setI(null);
    if (location.search.includes("tour")) history.replaceState(history.state, "", location.pathname);
  }, [role]);

  // Esc ends the tour wherever focus is.
  useEffect(() => {
    if (i === null) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") finish(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [i, finish]);

  useEffect(() => {
    const start = (e: Event) => { if ((e as CustomEvent).detail === role) setI(0); };
    addEventListener("konek:tour", start);
    const asked = new URLSearchParams(location.search).has("tour");
    const timer = asked || (auto && !localStorage.getItem(tourKey(role))) ? setTimeout(() => setI(0), 600) : undefined;
    return () => { removeEventListener("konek:tour", start); clearTimeout(timer); };
  }, [role, auto]);

  useLayoutEffect(() => {
    if (i === null) return;
    const el = find(stops[role][i] ?? []);
    if (el) el.scrollIntoView({ block: "center", behavior: "instant" });
    const measure = () => setBox(el ? el.getBoundingClientRect() : null);
    measure();
    next.current?.focus();
    addEventListener("resize", measure);
    addEventListener("scroll", measure, true);
    return () => { removeEventListener("resize", measure); removeEventListener("scroll", measure, true); };
  }, [i, role]);

  if (i === null) return <span hidden data-tour-host={role} />;
  const step = steps[i]!;
  const last = i === steps.length - 1;
  const low = box && box.top + box.height / 2 > innerHeight / 2;
  return (
    <div className="fixed inset-0 z-[60]">
      <span hidden data-tour-host={role} />
      {box ? <div aria-hidden="true" className="pointer-events-none fixed outline-4 outline-[#ffd52e] [box-shadow:0_0_0_9999px_rgba(21,23,28,.62)]"
        style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12 }} />
        : <div aria-hidden="true" className="fixed inset-0 bg-[#15171c]/60" />}
      <section role="dialog" aria-modal="true" aria-labelledby="tour-title" data-testid="tour"
        className={`fixed inset-x-3 mx-auto max-w-sm border-2 border-[#15171c] bg-white p-4 shadow-xl ${box ? (low ? "top-3" : "bottom-3") : "top-1/2 -translate-y-1/2"}`}>
        <p className="text-[15px] font-bold text-[#4b4f59]">{t.common.stepOf(i + 1, steps.length)}</p>
        <h2 id="tour-title" className="mt-1 text-xl font-extrabold leading-tight">{step.title}</h2>
        <p className="mt-1 text-lg">{step.text}</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="min-h-12 cursor-pointer px-1 font-bold underline" onClick={finish}>{t.common.skip}</button>
          <span className="flex gap-2">
            {i > 0 && <button type="button" className={outline} onClick={() => setI(i - 1)}>{t.common.previous}</button>}
            <button ref={next} type="button" className={solid} onClick={() => (last ? finish() : setI(i + 1))}>{last ? t.common.done : t.common.next}</button>
          </span>
        </div>
      </section>
    </div>
  );
}
