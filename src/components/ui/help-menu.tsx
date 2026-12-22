"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { startTour, type Role } from "../tour/steps";
import { Dialog } from "./dialog";
import { Icon } from "./icon";
import { outline, solid } from "./styles";

/** "Help" in every header: replay the tour, or read the questions and answers. */
export function HelpMenu({ role, tourHref, className = "" }: { role: Role; tourHref: string; className?: string }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const tour = () => {
    setOpen(false);
    if (document.querySelector(`[data-tour-host="${role}"]`)) startTour(role);
    else router.push(`${tourHref}?tour=1`);
  };
  return (
    <>
      <button type="button" data-tour="help" onClick={() => setOpen(true)} className={`inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-1.5 px-2 font-bold ${className}`}>
        <Icon name="help" /><span>{t.common.help}</span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t.common.help}>
        <button type="button" className={solid} onClick={tour}><Icon name="sparkle" />{t.common.showMeAround}</button>
        <Link className={outline} href={`/help#${role}`} onClick={() => setOpen(false)}><Icon name="help" />{t.common.questions}</Link>
        <button type="button" className="min-h-12 cursor-pointer font-bold underline" onClick={() => setOpen(false)}>{t.common.close}</button>
      </Dialog>
    </>
  );
}
