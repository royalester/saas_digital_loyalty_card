import type { Metadata } from "next";
import Link from "next/link";
import { LegalLinks } from "@/components/legal/legal-links";
import { Icon } from "@/components/ui/icon";
import { LangSwitch } from "@/components/ui/lang-switch";
import { outline } from "@/components/ui/styles";
import type { Role } from "@/components/tour/steps";
import { getT } from "@/i18n/server";

export const metadata: Metadata = { title: "Help" };
/** Where "Show me around" starts each role's tour. */
const start: Record<Role, string> = { customer: "/wallet", staff: "/staff", owner: "/dashboard", admin: "/admin" };

export default async function HelpPage() {
  const t = await getT();
  const roles = Object.keys(start) as Role[];
  return (
    <main className="mx-auto grid max-w-2xl gap-8 p-5 pb-16">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="-ml-1 inline-flex min-h-12 items-center gap-1.5 px-1 font-bold"><Icon name="back" />{t.common.home}</Link><LangSwitch />
      </div>
      <div><h1 className="text-4xl font-extrabold">{t.help.title}</h1><p className="mt-2 text-lg">{t.help.text}</p></div>
      <nav aria-label={t.help.title} className="flex flex-wrap gap-2">{roles.map((r) => <a key={r} href={`#${r}`} className={outline}>{t.help.roles[r]}</a>)}</nav>
      {roles.map((r) => (
        <section key={r} id={r} className="grid scroll-mt-4 gap-3">
          <h2 className="text-2xl font-extrabold">{t.help.roles[r]}</h2>
          <div className="divide-y-2 border-y-2">{t.help[r].map(([q, a]) => (
            <details key={q} className="group py-1"><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-lg font-bold">{q}<Icon name="chevron" className="size-5 transition-transform group-open:rotate-90" /></summary><p className="pb-4 text-lg">{a}</p></details>
          ))}</div>
          {r !== "admin" && <Link className="inline-flex min-h-12 items-center gap-1.5 justify-self-start font-bold underline" href={`${start[r]}?tour=1`}><Icon name="sparkle" />{t.help.tour}</Link>}
        </section>
      ))}
      <LegalLinks className="border-t-2 pt-3" />
    </main>
  );
}
