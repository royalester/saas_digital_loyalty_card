import Link from "next/link";
import type { ReactNode } from "react";
import { LegalLinks } from "@/components/legal/legal-links";
import { Icon } from "@/components/ui/icon";
import { LangSwitch } from "@/components/ui/lang-switch";
import { brand } from "@/config/brand";

export function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 p-6">
      <div className="flex items-center justify-between"><Link href="/" className="-ml-1 inline-flex min-h-12 items-center gap-1.5 px-1 font-bold"><Icon name="back" />{brand.name}</Link><LangSwitch /></div>
      <h1 className="text-4xl font-extrabold leading-tight">{title}</h1>{children}
      <LegalLinks className="border-t-2 pt-2 text-[15px]" />
    </main>
  );
}
