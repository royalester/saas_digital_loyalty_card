"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LegalLinks } from "@/components/legal/legal-links";
import { ConfirmButton } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/empty";
import { Icon } from "@/components/ui/icon";
import { outline, quiet } from "@/components/ui/styles";
import { useT } from "@/i18n/client";
import { cardOffers, removeCard } from "../actions";

type Props = { id: string; shop: string; slug: string; name: string; phone: string; offers: boolean };

/** What the shop holds about this customer, and the two choices they can make themselves. */
export function CardPrivacy({ id, shop, slug, name, phone, offers }: Props) {
  const t = useT();
  const p = t.customer.privacy;
  const router = useRouter();
  const [on, setOn] = useState(offers);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const toggle = () => start(async () => {
    setError(null);
    try {
      const r = await cardOffers(id, !on);
      if (r.ok) setOn(!on);
      else setError(r.message);
    } catch {
      setError(t.common.noConnection);
    }
  });
  return (
    <section aria-labelledby="my-details" className="grid gap-3 border-t-2 pt-6" data-testid="card-privacy">
      <h2 id="my-details" className="text-2xl font-extrabold">{p.title}</h2>
      <p>{p.text(shop)}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-lg">
        <dt className="text-[#4b4f59]">{p.name}</dt><dd className="font-bold">{name}</dd>
        <dt className="text-[#4b4f59]">{p.phone}</dt><dd className="font-bold tabular-nums">{phone}</dd>
      </dl>
      <p className="text-[15px] text-[#4b4f59]">{p.wrong}</p>
      <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[#15171c] bg-white p-3">
        <span><b className="block">{p.offers}</b><span role="status" data-testid="offers-state">{on ? p.offersOn : p.offersOff}</span></span>
        <button type="button" className={outline} onClick={toggle} disabled={busy} data-testid="offers-toggle">{busy ? t.common.working : on ? p.turnOff : p.turnOn}</button>
      </div>
      {error && <Notice ok={false}>{error}</Notice>}
      <div className="flex flex-wrap items-center gap-x-4">
        <Link href={`/privacy?shop=${encodeURIComponent(slug)}`} className={quiet}><Icon name="lock" />{p.read}</Link>
        <ConfirmButton label={p.remove} icon="x" title={p.removeTitle} text={p.removeText(shop)} confirm={p.remove} testId="remove-card"
          action={removeCard.bind(null, id)} onDone={() => router.replace("/wallet")} />
      </div>
      <LegalLinks className="text-[15px]" />
    </section>
  );
}
