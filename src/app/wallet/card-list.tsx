"use client";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { field } from "@/components/ui/styles";
import { useT } from "@/i18n/client";

export type Tile = { id: string; shop: string; balance: number; kind: "stamps" | "points"; color: string; line: string; ready: boolean; share: number };

/** Each card shows how close the next reward is. A search box appears once there are many. */
export function CardList({ tiles }: { tiles: Tile[] }) {
  const t = useT();
  const [q, setQ] = useState("");
  const shown = tiles.filter((c) => c.shop.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="grid gap-3">
      {tiles.length > 5 && <label className="font-bold">{t.customer.wallet.find}<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.customer.wallet.findPlaceholder} className={field} /></label>}
      {shown.length ? <ul className="grid gap-3">{shown.map((c) => (
        <li key={c.id}><Link href={`/wallet/${c.id}`} className="grid min-h-28 gap-2 p-4 text-white" style={{ background: c.color }}>
          <span className="flex items-start justify-between gap-4"><span className="text-2xl font-bold leading-tight">{c.shop}</span>
            <span className="text-right leading-none"><b className="block text-4xl font-extrabold tabular-nums">{c.balance}</b><span className="text-[15px]">{t.common.unit(c.kind, c.balance)}</span></span></span>
          {c.line && <span className="flex items-center gap-2 font-bold">{c.ready && <Icon name="gift" />}{c.line}</span>}
          {!c.ready && c.line && <span className="block h-2.5 bg-white/35" aria-hidden="true"><span className="block h-full bg-white" style={{ width: `${c.share * 100}%` }} /></span>}
        </Link></li>
      ))}</ul> : <p className="text-lg">{t.customer.wallet.noMatch}</p>}
    </div>
  );
}
