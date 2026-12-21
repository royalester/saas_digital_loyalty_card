"use client";
import { useEffect, useRef, useState } from "react";
import { Qr } from "@/components/qr";
import { getTheme } from "@/themes/registry";
import type { CardView } from "@/themes/view";

type Data = { view: CardView; token: string };
const EVERY = 5000;

/** Checks for new stamps while the card is on screen and keeps the QR code fresh. */
export function CardLive({ initial }: { initial: Data }) {
  const [data, setData] = useState(initial);
  const [added, setAdded] = useState(0);
  const [offline, setOffline] = useState(false);
  const [reward, setReward] = useState<string | null>(null);
  const balance = useRef(initial.view.balance);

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
          if (next.view.balance !== balance.current) setAdded(Math.max(0, next.view.balance - balance.current));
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
    document.addEventListener("visibilitychange", load);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener("visibilitychange", load); };
  }, [initial.view.id]);

  const { view, token } = data;
  const theme = getTheme(view.shop.themeId);
  const open = view.ready.find((r) => r.id === reward);
  if (open) return (<><theme.Reward view={view} reward={open} /><button className="btn" onClick={() => setReward(null)}>Back to my card</button></>);
  return (<>
    {offline && <p className="err" role="status">No connection. The QR code may not work until you&apos;re back online.</p>}
    <theme.Card view={view} added={added} qr={<Qr value={token} label="Your card's QR code" />} />
    <p className="sr-only" aria-live="polite">{view.balance} {view.kind}</p>
    {view.ready.map((r) => <button key={r.id} className="btn" onClick={() => setReward(r.id)}>{r.name}</button>)}
  </>);
}
