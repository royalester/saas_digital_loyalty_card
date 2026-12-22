"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { Result } from "@/lib/action";
import { useT } from "@/i18n/client";
import { Icon } from "./icon";

export type Hit = { id: string; title: string; sub?: string; right?: string; href?: string };
type Props = {
  label: string;
  placeholder: string;
  find: (q: string) => Promise<Result<Hit[]>>;
  /** Returns true when the text is long enough to search, so short text never reaches the server. */
  enough?: (q: string) => boolean;
  /** For results without a link, such as a customer on the counter phone. */
  onPick?: (hit: Hit) => void;
  shortcut?: boolean;
  big?: boolean;
  tour?: string;
};
const defaultEnough = (q: string) => q.trim().length >= 2;

/** Results appear while typing. Arrow keys move, Enter opens, Esc clears. "/" jumps here on a computer. */
export function SearchBox({ label, placeholder, find, enough = defaultEnough, onPick, shortcut, big, tour }: Props) {
  const t = useT();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [found, setHits] = useState<Hit[] | null>(null);
  const [failed, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [busy, start] = useTransition();
  const asked = useRef(0);

  useEffect(() => {
    if (!shortcut) return;
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !el.isContentEditable) { e.preventDefault(); input.current?.focus(); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [shortcut]);

  useEffect(() => {
    if (!enough(q)) return;
    const n = ++asked.current;
    const timer = setTimeout(() => start(async () => {
      try {
        const r = await find(q.trim());
        if (n !== asked.current) return;
        if (r.ok) { setHits(r.data); setError(null); setActive(0); } else { setHits(null); setError(r.message); }
      } catch {
        if (n === asked.current) setError(t.common.noConnection);
      }
    }), 250);
    return () => clearTimeout(timer);
  }, [q, find, enough, t]);

  const pick = (h: Hit) => { onPick?.(h); setQ(""); setHits(null); };
  // Too-short text shows a hint instead of the last results.
  const hits = enough(q) ? found : null;
  const error = enough(q) ? failed : null;
  const open = hits !== null || error !== null || (q.trim().length > 0 && !enough(q));
  return (
    <div className="relative" data-tour={tour}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className={`flex items-center border-2 border-[#15171c] bg-white ${big ? "min-h-14" : "min-h-12"}`}>
        <Icon name="search" className="ml-3 size-5" />
        <input id={id} ref={input} type="search" role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" autoComplete="off" enterKeyHint="search"
          value={q} placeholder={placeholder} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (!hits?.length) { if (e.key === "Escape") setQ(""); return; }
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
            if (e.key === "Escape") { setQ(""); setHits(null); }
            if (e.key === "Enter") {
              e.preventDefault();
              const h = hits[active];
              if (h?.href) document.getElementById(`${id}-${h.id}`)?.click(); else if (h) pick(h);
            }
          }}
          className={`min-w-0 flex-1 bg-transparent px-3 outline-none ${big ? "text-xl" : "text-lg"} [&::-webkit-search-cancel-button]:hidden`} />
        {q && <button type="button" aria-label={t.common.clear} onClick={() => { setQ(""); input.current?.focus(); }} className="grid size-12 cursor-pointer place-content-center"><Icon name="x" /></button>}
        {shortcut && !q && <kbd className="mr-3 hidden border border-[#b9bcc4] px-1.5 text-sm text-[#4b4f59] md:block" title={t.common.searchShortcut}>/</kbd>}
      </div>
      {open && (
        <div id={`${id}-list`} role="listbox" aria-label={label} aria-busy={busy} className="absolute inset-x-0 top-full z-30 max-h-[60vh] overflow-auto border-2 border-t-0 border-[#15171c] bg-white shadow-lg">
          {!enough(q) ? <p className="p-3">{t.common.typeMore}</p>
            : error ? <p role="alert" className="p-3 font-bold text-[#a30f1d]">{error}</p>
            : hits && !hits.length ? <p className="p-3">{t.common.noResults(q.trim())}</p>
            : hits?.map((h, i) => {
              const body = <><span className="min-w-0"><b className="block truncate">{h.title}</b>{h.sub && <span className="block truncate text-[15px] text-[#4b4f59]">{h.sub}</span>}</span>
                <span className="flex items-center gap-2">{h.right && <b className="tabular-nums">{h.right}</b>}<Icon name="chevron" /></span></>;
              const look = `flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 border-b px-3 py-2 text-left last:border-b-0 ${i === active ? "bg-[#ffd52e]" : "hover:bg-[#f1f2f4]"}`;
              return h.href
                ? <Link key={h.id} id={`${id}-${h.id}`} role="option" aria-selected={i === active} href={h.href} onClick={() => setQ("")} className={look}>{body}</Link>
                : <button key={h.id} type="button" role="option" aria-selected={i === active} onClick={() => pick(h)} className={look}>{body}</button>;
            })}
        </div>
      )}
    </div>
  );
}
