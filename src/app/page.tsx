import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";
import { LangSwitch } from "@/components/ui/lang-switch";
import { brand } from "@/config/brand";
import { getT } from "@/i18n/server";

/** Checked at build time, so the link never appears on the live site. */
const local = process.env.NODE_ENV !== "production";

export default async function Home() {
  const t = await getT();
  const roles: [href: string, icon: IconName, text: { title: string; text: string }, look: string][] = [
    ["/wallet", "wallet", t.home.customer, "bg-[#d3202b] text-white border-[#d3202b]"],
    ["/staff", "scan", t.home.staff, "bg-white"],
    ["/dashboard", "shop", t.home.owner, "bg-white"],
  ];
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-start gap-7 p-5 pt-4 sm:content-center">
      <div className="flex items-center justify-between gap-3"><p className="text-lg font-extrabold">{brand.name}</p><LangSwitch /></div>
      <div><h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">{brand.tagline}</h1><p className="mt-3 text-xl">{t.home.title}</p></div>
      <ul className="grid gap-3">
        {roles.map(([href, icon, text, look]) => (
          <li key={href}><Link href={href} className={`flex min-h-24 items-center gap-4 border-2 border-[#15171c] p-4 ${look}`}>
            <Icon name={icon} className="size-9" /><span className="flex-1"><b className="block text-xl leading-tight">{text.title}</b><span className="block text-[17px]">{text.text}</span></span><Icon name="chevron" className="size-6" />
          </Link></li>
        ))}
      </ul>
      <section className="border-t-2 pt-5"><h2 className="mb-3 text-xl font-extrabold">{t.home.howTitle}</h2>
        <ol className="grid gap-3">{t.home.how.map((s, i) => <li key={s} className="flex items-start gap-3 text-lg"><span className="grid size-8 flex-none place-content-center bg-[#ffd52e] font-extrabold">{i + 1}</span>{s}</li>)}</ol>
      </section>
      <p className="flex flex-wrap gap-x-5 gap-y-2"><Link className="inline-flex min-h-12 items-center gap-1.5 font-bold underline" href="/help"><Icon name="help" />{t.common.help}</Link>
        {local && <Link className="inline-flex min-h-12 items-center font-bold underline" href="/demo">{t.home.sample}</Link>}</p>
    </main>
  );
}
