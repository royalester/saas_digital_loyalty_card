import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@/config/brand";
import { LegalLinks } from "@/components/legal/legal-links";
import { getT } from "@/i18n/server";
import type { Role } from "../tour/steps";
import { HelpMenu } from "./help-menu";
import { Icon } from "./icon";
import { LangSwitch } from "./lang-switch";
import { BottomNav, SideNav, type NavItem } from "./nav";

type Props = { role: Role; home: string; place: string; nav: NavItem[]; main: number; navLabel: string; search?: ReactNode; signOut: () => Promise<void>; banner?: ReactNode; children: ReactNode };

/** The frame for the owner and admin screens: menu at the side (computer) or bottom (phone), search and help at the top. */
export async function AppShell({ role, home, place, nav, main, navLabel, search, signOut, banner, children }: Props) {
  const t = await getT();
  const out = <form action={signOut}><button className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-3 font-bold hover:bg-[#f1f2f4]"><Icon name="signOut" />{t.common.signOut}</button></form>;
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto border-r-2 border-[#15171c] p-4 md:flex">
        <Link href={home} className="block"><span className="block text-[15px]">{brand.name}</span><span className="block text-xl font-extrabold leading-tight">{place}</span></Link>
        <SideNav items={nav} label={navLabel} footer={<div className="mt-4 border-t-2 pt-3">{out}<LegalLinks className="px-3 text-[15px]" /></div>} />
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b-2 border-[#15171c] bg-white">
          <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-2 sm:px-6">
            <Link href={home} className="min-w-0 flex-1 md:hidden"><span className="block text-[13px]">{brand.name}</span><span className="block truncate text-lg font-extrabold leading-tight">{place}</span></Link>
            {search && <div className="hidden flex-1 md:block">{search}</div>}
            <HelpMenu role={role} tourHref={home} /><LangSwitch />
          </div>
          {search && <div className="px-4 pb-3 md:hidden">{search}</div>}
        </header>
        {banner && <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6">{banner}</div>}
        <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:px-6 md:pb-16">{children}</main>
      </div>
      <BottomNav items={nav} main={main} label={navLabel} footer={<div className="mt-3 border-t-2 pt-2">{out}<LegalLinks className="px-3 text-[15px]" /></div>} />
    </div>
  );
}

/** The heading at the top of each screen, with a way back on inner screens. */
export function PageHead({ title, text, back, action }: { title: string; text?: string; back?: { href: string; label: string }; action?: ReactNode }) {
  return (
    <div className="grid gap-1">
      {back && <Link href={back.href} className="-ml-1 inline-flex min-h-12 items-center gap-1.5 justify-self-start px-1 font-bold"><Icon name="back" />{back.label}</Link>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h1>{action}
      </div>
      {text && <p className="max-w-prose text-lg text-[#33363f]">{text}</p>}
    </div>
  );
}
