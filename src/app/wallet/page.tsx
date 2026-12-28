import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LegalLinks } from "@/components/legal/legal-links";
import { Empty } from "@/components/ui/empty";
import { HelpMenu } from "@/components/ui/help-menu";
import { Icon } from "@/components/ui/icon";
import { LangSwitch } from "@/components/ui/lang-switch";
import { memberships, tenants } from "@/db/schema";
import { withWallet } from "@/db/with-tenant";
import { getT } from "@/i18n/server";
import { readableAccent } from "@/lib/color";
import { currentWallet } from "@/lib/session";
import { getCard } from "@/modules/loyalty/queries";
import { getTheme } from "@/themes/registry";
import { toCardView } from "@/themes/view";
import { CardList, type Tile } from "./card-list";

export const metadata: Metadata = { title: "My cards" };
export default async function WalletPage({ searchParams }: { searchParams: Promise<{ tour?: string }> }) {
  const [t, wallet, { tour }] = await Promise.all([getT(), currentWallet(), searchParams]);
  const w = t.customer.wallet;
  const tiles: Tile[] = wallet ? await withWallet(wallet, async (tx) => {
    const ids = await tx.select({ id: memberships.id }).from(memberships).innerJoin(tenants, eq(tenants.id, memberships.tenantId)).orderBy(asc(tenants.name));
    const out: Tile[] = [];
    for (const { id } of ids) {
      const card = await getCard(tx, id);
      if (!card) continue;
      const v = toCardView(card);
      out.push({
        id, shop: v.shop.name, balance: v.balance, kind: v.kind, color: readableAccent(card.shop.themeOptions.accent, getTheme(card.shop.themeId).defaultAccent),
        line: v.ready[0] ? w.ready(v.ready[0].name) : v.goal ? w.progress(v.goal.cost - v.balance, v.kind, v.goal.name) : "",
        ready: v.ready.length > 0, share: v.goal ? Math.min(1, v.balance / v.goal.cost) : 0,
      });
    }
    return out;
  }) : [];
  // "Show me around" from Help: the tour lives on a card.
  if (tour && tiles[0]) redirect(`/wallet/${tiles[0].id}?tour=1`);
  return (
    <main className="mx-auto grid max-w-md gap-6 p-4 pb-16">
      <div className="flex items-center gap-1">
        <Link href="/" className="-ml-1 inline-flex min-h-12 flex-1 items-center gap-1.5 px-1 font-bold"><Icon name="back" />{t.common.home}</Link>
        <HelpMenu role="customer" tourHref="/wallet" /><LangSwitch />
      </div>
      <h1 className="text-4xl font-extrabold">{w.title}</h1>
      {tiles.length ? <CardList tiles={tiles} /> : <Empty icon="qr" title={w.empty.title} text={w.empty.text} />}
      {tiles.length <= 1 && (
        <section><h2 className="mb-3 text-xl font-extrabold">{w.howTitle}</h2>
          <ol className="grid gap-3">{w.how.map((s, i) => <li key={s} className="flex items-center gap-3 text-lg"><span className="grid size-9 flex-none place-content-center bg-[#ffd52e] font-extrabold">{i + 1}</span>{s}</li>)}</ol>
        </section>
      )}
      <section className="border-t-2 pt-5"><h2 className="flex items-center gap-2 text-xl font-extrabold"><Icon name="phone" />{w.lostTitle}</h2><p className="mt-1 text-lg">{w.lostText}</p></section>
      <LegalLinks className="text-[15px]" />
    </main>
  );
}
