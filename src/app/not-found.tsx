import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { LangSwitch } from "@/components/ui/lang-switch";
import { outline, solid } from "@/components/ui/styles";
import { getT } from "@/i18n/server";

export default async function NotFound() {
  const t = (await getT()).common.notFound;
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-6">
      <LangSwitch className="fixed right-2 top-2" />
      <h1 className="text-3xl font-extrabold">{t.title}</h1><p className="text-lg">{t.text}</p>
      <div className="flex flex-wrap gap-2"><Link className={solid} href="/wallet"><Icon name="wallet" />{t.cards}</Link><Link className={outline} href="/"><Icon name="home" />{t.home}</Link></div>
    </main>
  );
}
