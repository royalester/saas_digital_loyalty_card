"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useT } from "@/i18n/client";
import { Badge } from "./empty";
import { Dialog } from "./dialog";
import { Icon, type IconName } from "./icon";

export type NavItem = { href: string; label: string; icon: IconName; tour: string; badge?: number | string; exact?: boolean };
const isHere = (path: string, it: NavItem) => (it.exact ? path === it.href : path === it.href || path.startsWith(it.href + "/"));

/** The full menu, down the side on a computer. */
export function SideNav({ items, label, footer }: { items: NavItem[]; label: string; footer?: ReactNode }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="grid gap-1">
      {items.map((it) => {
        const here = isHere(path, it);
        return (
          <Link key={it.href} href={it.href} data-tour={it.tour} aria-current={here ? "page" : undefined}
            className={`flex min-h-12 items-center gap-3 px-3 font-bold ${here ? "bg-[#15171c] text-white" : "hover:bg-[#f1f2f4]"}`}>
            <Icon name={it.icon} /><span className="flex-1">{it.label}</span>{it.badge ? <Badge tone="red">{it.badge}</Badge> : null}
          </Link>
        );
      })}
      {footer}
    </nav>
  );
}

/** The main places, along the bottom of a phone screen. Everything else sits under More. */
export function BottomNav({ items, main, label, footer }: { items: NavItem[]; main: number; label: string; footer?: ReactNode }) {
  const t = useT();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const rest = items.slice(main);
  const moreHere = rest.some((it) => isHere(path, it));
  const cell = "relative flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-[13px] font-bold leading-tight";
  const badges = rest.reduce((n, it) => n + (Number(it.badge) || 0), 0);
  return (
    <>
      <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-40 grid border-t-2 border-[#15171c] bg-white pb-[env(safe-area-inset-bottom)] md:hidden" style={{ gridTemplateColumns: `repeat(${main + 1}, 1fr)` }}>
        {items.slice(0, main).map((it) => {
          const here = isHere(path, it);
          return (
            <Link key={it.href} href={it.href} data-tour={it.tour} aria-current={here ? "page" : undefined} className={`${cell} ${here ? "bg-[#15171c] text-white" : ""}`}>
              <Icon name={it.icon} className="size-6" /><span>{it.label}</span>
              {it.badge ? <span className="absolute right-2 top-1"><Badge tone="red">{it.badge}</Badge></span> : null}
            </Link>
          );
        })}
        <button type="button" data-tour="nav-more" aria-haspopup="dialog" onClick={() => setOpen(true)} className={`${cell} cursor-pointer ${moreHere ? "bg-[#15171c] text-white" : ""}`}>
          <Icon name="menu" className="size-6" /><span>{t.common.more}</span>
          {badges ? <span className="absolute right-2 top-1"><Badge tone="red">{badges}</Badge></span> : null}
        </button>
      </nav>
      <Dialog open={open} onClose={() => setOpen(false)} title={t.common.more}>
        <div className="grid gap-1">
          {rest.map((it) => (
            <Link key={it.href} href={it.href} onClick={() => setOpen(false)} aria-current={isHere(path, it) ? "page" : undefined} className="flex min-h-14 items-center gap-3 border-b px-2 text-lg font-bold">
              <Icon name={it.icon} className="size-6" /><span className="flex-1">{it.label}</span>{it.badge ? <Badge tone="red">{it.badge}</Badge> : null}<Icon name="chevron" />
            </Link>
          ))}
          {footer}
        </div>
      </Dialog>
    </>
  );
}
