import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { balances, memberships, tenants } from "@/db/schema";
import { withWallet } from "@/db/with-tenant";
import { readableAccent } from "@/lib/color";
import { currentWallet } from "@/lib/session";
import { getTheme } from "@/themes/registry";

export const metadata: Metadata = { title: "My cards" };
export default async function WalletPage() {
  const wallet = await currentWallet();
  const cards = wallet ? await withWallet(wallet, (tx) =>
    tx.select({ id: memberships.id, units: balances.units, shop: tenants }).from(memberships)
      .innerJoin(balances, eq(balances.membershipId, memberships.id)).innerJoin(tenants, eq(tenants.id, memberships.tenantId)).orderBy(asc(tenants.name))) : [];
  return (
    <main className="mx-auto max-w-md p-5">
      <h1 className="mb-5 text-4xl font-extrabold">My cards</h1>
      {!cards.length && <p className="text-lg">No cards yet. Scan the QR code at a shop&apos;s counter to get your first one.</p>}
      <ul className="grid gap-3">
        {cards.map((c) => (
          <li key={c.id}><Link href={`/wallet/${c.id}`} className="flex min-h-24 items-end justify-between gap-4 p-4 text-white" style={{ background: readableAccent(c.shop.themeOptions.accent, getTheme(c.shop.themeId).defaultAccent) }}>
            <span className="text-2xl font-bold leading-tight">{c.shop.name}</span><span className="text-4xl font-extrabold tabular-nums">{c.units}</span></Link></li>
        ))}
      </ul>
    </main>
  );
}
