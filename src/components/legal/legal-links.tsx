"use client";
import Link from "next/link";
import { useT } from "@/i18n/client";

/** Privacy · Terms · Help, at the foot of every main screen, so customers and owners can always find them. */
export function LegalLinks({ className = "" }: { className?: string }) {
  const l = useT().legal.page.links;
  const links: [string, string][] = [["/privacy", l.privacy], ["/terms", l.terms], ["/help", l.help]];
  return (
    <div aria-label={l.label} role="group" className={`flex flex-wrap gap-x-5 ${className}`}>
      {links.map(([href, text]) => <Link key={href} href={href} className="inline-flex min-h-12 items-center font-bold underline underline-offset-4">{text}</Link>)}
    </div>
  );
}
