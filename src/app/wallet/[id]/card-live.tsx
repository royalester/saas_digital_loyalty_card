"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Qr } from "@/components/qr";
import { Themed } from "@/components/themed";
import { Tour } from "@/components/tour/tour";
import { Badge } from "@/components/ui/empty";
import { HelpMenu } from "@/components/ui/help-menu";
import { Icon } from "@/components/ui/icon";
import { LangSwitch } from "@/components/ui/lang-switch";
import { outline, solid } from "@/components/ui/styles";
import { useDates, useT } from "@/i18n/client";
import { getTheme } from "@/themes/registry";
import type { CardView } from "@/themes/view";

type Data = { view: CardView; token: string };
type Install = Event & { prompt: () => Promise<void> };
const EVERY = 5000;

/** Checks for new stamps while the card is on screen and keeps the QR code fresh. */
export function CardLive({ initial, fresh, away, privacy }: { initial: Data; fresh: boolean; away?: string; privacy?: ReactNode }) {
  const t = useT();
  const c = t.customer.card;
  const dates = useDates();
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [added, setAdded] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [reward, setReward] = useState<string | null>(null);
  const [welcome, setWelcome] = useState(fresh);
  const [install, setInstall] = useState<Install | null>(null);
  const balance = useRef(initial.view.balance);
  const ready = useRef(new Set(initial.view.ready.map((r) => r.id)));
  // A first visit opens reviews and a return ends the away note. Both come from the server, so the page is fetched again once.
  const stale = useRef(!!away || !initial.view.log.length);
  const [won, setWon] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        try {
          const res = await fetch(`/api/cards/${initial.view.id}`, { cache: "no-store" });
          if (stop) return;
          if (res.status === 404) return location.reload();
          if (!res.ok) throw new Error();
          const next = (await res.json()) as Data;
          if (stop) return;
          const gained = next.view.balance - balance.current;
          if (gained !== 0) setAdded(Math.max(0, gained));
          if (gained > 0 && stale.current) { stale.current = false; router.refresh(); }
          if (gained > 0) setFlash(t.customer.card.added(gained, next.view.kind));
          const newly = next.view.ready.find((r) => !ready.current.has(r.id));
          if (newly) setWon(newly.name);
          ready.current = new Set(next.view.ready.map((r) => r.id));
          balance.current = next.view.balance;
          setData(next);
          setOffline(false);
        } catch {
          if (!stop) setOffline(true);
        }
      }
      if (!stop) timer = setTimeout(load, EVERY);
    };
    timer = setTimeout(load, EVERY);
    // The phone says when signal drops or comes back; check the card again straight away.
    const lost = () => setOffline(true);
    document.addEventListener("visibilitychange", load);
    addEventListener("online", load);
    addEventListener("offline", lost);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener("visibilitychange", load); removeEventListener("online", load); removeEventListener("offline", lost); };
  }, [initial.view.id, t, router]);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 6000);
    return () => clearTimeout(timer);
  }, [flash]);

  // The browser's own "install" offer, where it has one.
  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); setInstall(e as Install); };
    addEventListener("beforeinstallprompt", keep);
    return () => removeEventListener("beforeinstallprompt", keep);
  }, []);
  useEffect(() => { if (fresh) history.replaceState(history.state, "", location.pathname); }, [fresh]);

  const { view, token } = data;
  const theme = getTheme(view.shop.themeId);
  const open = view.ready.find((r) => r.id === reward);
  const kind = view.kind;

  const top = (
    <div className="app">
      <div className="flex items-center gap-1 border-b-2 border-[#15171c] px-2">
        <Link href="/wallet" data-tour="back" className="inline-flex min-h-12 items-center gap-1.5 px-1 font-bold"><Icon name="back" />{c.back}</Link>
        <span className="min-w-0 flex-1 truncate text-center font-bold max-[399px]:invisible max-[359px]:hidden">{view.shop.name}</span>
        {/* On the smallest phones the words stay and the small icons go, so the bar fits. */}
        <HelpMenu role="customer" tourHref={`/wallet/${view.id}`} className="px-1 max-[399px]:[&_svg]:hidden" /><LangSwitch className="px-1 max-[399px]:[&_svg]:hidden" />
      </div>
      {offline && <p role="status" className="m-3 border-2 border-[#a30f1d] p-3 font-bold text-[#a30f1d]">{c.offline}</p>}
      {welcome && (
        <section className="m-3 grid gap-2 border-2 border-[#0d6b37] bg-[#e7f5ec] p-4">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold"><Icon name="party" className="size-7" />{c.welcomeTitle}</h1>
          <p>{c.welcomeText}</p>
          {!install && <p>{c.installTip}</p>}
          <div className="flex flex-wrap gap-2">
            {install && <button type="button" className={solid} onClick={async () => { await install.prompt(); setInstall(null); }}><Icon name="plus" />{c.install}</button>}
            <button type="button" className={outline} onClick={() => setWelcome(false)}>{c.gotIt}</button>
          </div>
        </section>
      )}
      {away && !flash && data.view.balance === initial.view.balance && <p className="m-3 flex items-start gap-2 border-2 border-[#15171c] p-3 font-bold" data-testid="away-note"><Icon name="bell" />{away}</p>}
      {won && !open && (
        <p role="status" className="m-3 flex items-start gap-2 bg-[#ffd52e] p-4 text-lg font-extrabold"><Icon name="party" className="size-7" /><span className="flex-1">{c.celebrate(won)}</span>
          <button type="button" aria-label={t.common.close} className="grid size-12 flex-none cursor-pointer place-content-center" onClick={() => setWon(null)}><Icon name="x" /></button></p>
      )}
      {flash && !won && <p role="status" className="m-3 bg-[#0d6b37] p-3 text-center text-lg font-extrabold text-white">{flash}</p>}
    </div>
  );

  if (open)
    return (
      <Themed themeId={view.shop.themeId} accent={view.shop.accent} top={top}>
        <theme.Reward view={view} reward={open} /><button className="btn" onClick={() => setReward(null)}>{c.backToCard}</button>
      </Themed>
    );

  const below = (
    <div className="app grid gap-7 px-4 pb-14 pt-6">
      <section data-tour="rewards">
        <h2 className="mb-2 text-2xl font-extrabold">{c.rewards}</h2>
        <ul className="divide-y-2 border-y-2">{view.rewards.map((r) => {
          const isReady = r.state === "ready";
          const left = r.cost - view.balance;
          return (
            <li key={r.id} className="grid gap-2 py-3">
              <div className="flex items-start justify-between gap-3">
                <span><b className="text-lg">{r.name}</b>{r.details && <span className="block text-[15px] text-[#4b4f59]">{r.details}</span>}</span>
                <span className="flex-none text-right">{isReady ? <Badge tone="green">{c.ready}</Badge> : r.state === "claimed" ? <Badge tone="dark">{c.gotThis}</Badge> : <span className="text-[15px]">{view.along ? c.at(r.cost, kind) : c.cost(r.cost, kind)}</span>}</span>
              </div>
              {isReady ? <button type="button" className={solid} onClick={() => { setReward(r.id); setWon(null); scrollTo(0, 0); }}><Icon name="gift" />{c.show}: {r.name}</button> : r.state === "claimed" ? <p className="text-[15px]">{c.comesBack}</p> : (<>
                <div className="h-3 border-2 border-[#15171c] bg-white" aria-hidden="true"><div className="h-full bg-[#15171c]" style={{ width: `${Math.min(100, (view.balance / r.cost) * 100)}%` }} /></div>
                <p className="text-[15px]">{c.toGo(left, kind)}</p>
              </>)}
            </li>
          );
        })}</ul>
      </section>
      <section data-tour="visits">
        <h2 className="mb-2 text-2xl font-extrabold">{c.visits}</h2>
        {view.log.length ? <ul className="divide-y border-y">{view.log.map((e) => (
          <li key={e.id} className="flex min-h-12 items-center justify-between gap-3 py-2">
            <span><b>{e.kind === "redeem" ? c.claimed : e.kind === "expire" ? c.expired : c.visit}</b>{e.what && <span className="text-[#4b4f59]"> · {e.what}</span>}<span className="block text-[15px] text-[#4b4f59]">{dates.day.format(new Date(e.at))}</span></span>
            <b className="tabular-nums">{e.units > 0 ? c.earned(e.units, kind) : e.units || ""}</b>
          </li>
        ))}</ul> : <p>{c.noVisits}</p>}
      </section>
      {privacy}
      <Tour role="customer" />
    </div>
  );

  return (
    <Themed themeId={view.shop.themeId} accent={view.shop.accent} top={top} below={below}>
      <theme.Card view={view} added={added} qr={<div data-tour="qr"><Qr value={token} label={c.qr} /></div>} />
      <p className="sr-only" aria-live="polite" data-testid="balance-live">{view.balance} {view.kind}</p>
    </Themed>
  );
}
