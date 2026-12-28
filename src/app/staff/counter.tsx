"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Qr } from "@/components/qr";
import { Tour } from "@/components/tour/tour";
import { ConfirmButton, Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { SearchBox, type Hit } from "@/components/ui/search";
import { useDates, useT } from "@/i18n/client";
import type { Result } from "@/lib/action";
import type { ProgramConfig } from "@/modules/programs/schema";
import { claimReward, findByCode, giveUnits, moveCard, openCard, searchCustomers, signOut, undo, type StaffCard } from "./actions";
import { Scanner } from "./scanner";
import { btn, PinPad, plain, primary, Problem, StaffBar, type Person } from "./sign-in";

type Today = { visits: number; recent: { id: string; name: string; phone: string }[] };
const AUTO_BACK = 6;
/** Ready-made amounts: 1 to 3 stamps' worth for counted items, common bills for points. */
function picks(c: ProgramConfig): string[] {
  if (c.type === "quantity_stamp") return [1, 2, 3].map((n) => String(Number(((c.milliPerStamp / 1000) * n).toFixed(3))));
  if (c.type === "spend_points") return ["100", "200", "500", "1000"];
  return [];
}
const enough = (q: string) => q.replace(/\D/g, "").length >= 4 || q.replace(/[\d\s+().-]/g, "").length >= 2;

export function Counter({ shop, slug, person, managers, today }: { shop: string; slug: string; person: Person; managers: Person[]; today: Today }) {
  const t = useT();
  const s = t.staff;
  const dates = useDates();
  const router = useRouter();
  const [card, setCard] = useState<StaffCard | null>(null);
  const [done, setDone] = useState<{ text: string; card: StaffCard } | null>(null);
  const [left, setLeft] = useState(AUTO_BACK);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [manager, setManager] = useState<Person | null>(null);
  const [scanning, setScanning] = useState(false);
  const [joinLink, setJoinLink] = useState<string | null>(null);
  const [busy, start] = useTransition();
  // One key per action. A retry after a lost connection reuses it, so nothing is counted twice.
  const key = useRef("");
  const freshKey = () => { key.current = crypto.randomUUID(); };
  useEffect(freshKey, []);

  function act<T>(work: () => Promise<Result<T>>, then: (data: T) => void) {
    if (busy) return;
    setError(null);
    start(async () => {
      try {
        const r = await work();
        if (!r.ok) return setError(r);
        freshKey();
        then(r.data);
      } catch {
        setError({ code: "offline", message: s.noConnection });
      }
    });
  }
  const show = (c: StaffCard) => { setCard(c); setAmount(""); setDone(null); setLink(null); setManager(null); };
  const reset = () => { setCard(null); setError(null); setDone(null); setLink(null); setManager(null); };
  const finished = (text: string, c: StaffCard) => { setDone({ text, card: c }); setCard(c); setLeft(AUTO_BACK); router.refresh(); };

  // The Done screen goes back to the counter by itself, ready for the next customer.
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => (left <= 1 ? reset() : setLeft(left - 1)), 1000);
    return () => clearTimeout(timer);
  }, [done, left]);
  // "Show me around" starts from the counter's first screen.
  useEffect(() => {
    const home = (e: Event) => { if ((e as CustomEvent).detail === "staff") reset(); };
    addEventListener("konek:tour", home);
    return () => removeEventListener("konek:tour", home);
  }, []);

  const switchButton = <button type="button" data-tour="switch" className="inline-flex min-h-12 cursor-pointer items-center gap-1.5 px-2 font-bold" onClick={() => signOut()}><Icon name="move" /><span className="hidden min-[380px]:inline">{s.switchPerson}</span><span className="sr-only min-[380px]:hidden">{s.switchPerson}</span></button>;

  // One tour for every screen, so starting it from Help survives the jump back to the first screen.
  const wrap = (screen: ReactNode) => <>{screen}<Tour role="staff" /></>;

  if (done) {
    const v = done.card.view;
    return wrap(
      <main className="grid min-h-dvh content-center gap-6 bg-[#0d6b37] p-6 text-center text-white">
        <Icon name="ok" className="mx-auto size-20" />
        <div><h1 className="text-5xl font-extrabold">{s.done}</h1><p role="status" className="mt-2 text-2xl font-bold">{done.text}</p></div>
        <p><span className="block text-lg">{s.balanceNow(v.kind)}</span><strong className="block text-8xl font-extrabold tabular-nums" data-testid="balance">{v.balance}</strong></p>
        <div className="mx-auto grid w-full max-w-sm gap-3">
          <button type="button" autoFocus className={btn + "min-h-16 bg-white text-2xl text-[#0d6b37]"} onClick={reset}><Icon name="scan" className="size-7" />{s.nextCustomer}</button>
          <button type="button" className={btn + "underline"} onClick={() => { setDone(null); }}>{s.backTo(v.customer)}</button>
          <p aria-hidden="true">{s.autoBack(left)}</p>
        </div>
      </main>
    );
  }

  if (!card)
    return wrap(
      <main className="mx-auto grid max-w-md gap-5 p-4 pb-12">
        <StaffBar shop={shop}>{switchButton}</StaffBar>
        <p className="-mt-3 flex items-center gap-2 text-[15px]"><Icon name="person" className="size-4" />{person.name}</p>
        <Problem text={error?.message ?? null} />
        <section className="grid gap-3">
          {scanning ? (<>
            <p className="text-lg font-bold">{s.cameraHelp}</p>
            <Scanner onCode={(code) => act(() => findByCode(code), show)} />
            <button type="button" className={plain} onClick={() => setScanning(false)}><Icon name="x" />{s.closeCamera}</button>
          </>) : <button type="button" data-tour="scan" className={primary + " min-h-24 text-2xl"} onClick={() => setScanning(true)}><Icon name="scan" className="size-9" />{s.scan}</button>}
        </section>
        <SearchBox label={s.search} placeholder={s.searchPlaceholder} find={searchCustomers} enough={enough} big tour="search"
          onPick={(h: Hit) => act(() => openCard(h.id), show)} />
        <section data-tour="today" className="grid gap-2 border-t-2 pt-4">
          <h2 className="text-xl font-extrabold">{s.today}</h2>
          <p className="text-lg">{today.visits ? s.todayVisits(today.visits) : s.todayNone}</p>
          {today.recent.length > 0 && (<>
            <h3 className="mt-1 font-bold">{s.recent}</h3>
            <ul className="grid gap-2">{today.recent.map((r) => (
              <li key={r.id}><button type="button" disabled={busy} onClick={() => act(() => openCard(r.id), show)} className={plain.replace("justify-center", "justify-between") + " w-full text-left"}>
                <span><span className="block">{r.name}</span><span className="block text-[15px] font-normal">{r.phone}</span></span><Icon name="chevron" /></button></li>
            ))}</ul>
          </>)}
        </section>
        <button type="button" data-tour="join-qr" className={plain} onClick={() => setJoinLink(`${location.origin}/s/${slug}`)}><Icon name="qr" />{s.joinQr}</button>
        <Dialog open={!!joinLink} onClose={() => setJoinLink(null)} title={s.joinQrTitle}>
          <p className="text-lg">{s.joinQrText}</p>
          {joinLink && <div className="mx-auto w-64"><Qr value={joinLink} label={s.joinQrTitle} /></div>}
          <button type="button" className={primary} onClick={() => setJoinLink(null)}>{t.common.close}</button>
        </Dialog>
      </main>
    );

  const { view, config } = card;
  const ask = config.type === "quantity_stamp" ? s.howMany(config.unitLabel) : config.type === "spend_points" ? s.amountPaid : null;
  const give = (m?: { staffId: string; pin: string }) =>
    act(() => giveUnits({ membershipId: view.id, key: key.current, amount: ask ? amount : "", manager: m }), (d) => finished(s.added(d.units, view.kind, view.customer), d.card));
  const needsApproval = error?.code === "needs_approval" || manager;
  const entry = (e: StaffCard["view"]["log"][number]) =>
    `${dates.dayTime.format(new Date(e.at))} · ${e.kind === "redeem" ? t.customer.card.claimed : t.customer.card.visit}${e.what ? ` · ${e.what}` : ""}${e.units ? ` · ${e.units > 0 ? "+" : ""}${e.units}` : ""}`;

  return wrap(
    <main className="mx-auto grid max-w-md gap-4 p-4 pb-12">
      <StaffBar shop={shop}>{switchButton}</StaffBar>
      <button type="button" className={btn + "justify-self-start px-1"} onClick={reset}><Icon name="back" />{s.nextCustomer}</button>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0"><h2 className="text-3xl font-extrabold leading-tight">{view.customer}</h2><p>{card.phone}{view.tier && ` · ${view.tier}`}</p></div>
        <p className="text-right leading-none"><strong className="block text-6xl font-extrabold tabular-nums" data-testid="balance">{view.balance}</strong>{t.common.unit(view.kind, view.balance)}</p>
      </div>
      {/* Along the way, the last reward starts the card again, so earlier ones are given first. */}
      {view.ready.filter((r) => !view.along || !r.spends || view.ready.length === 1).map((r) => (
        <div key={r.id} className="grid gap-2 bg-[#ffd52e] p-4">
          <p className="flex items-center gap-2 text-xl font-extrabold"><Icon name="gift" className="size-6" />{s.readyBanner(r.name)}</p>
          <ConfirmButton look="solid" tone="normal" icon="gift" label={s.give(r.name)} title={s.giveTitle(r.name)} text={!view.along ? s.giveText(r.cost, view.kind) : r.spends ? s.giveLast(r.spends, view.kind) : s.giveKeep(view.kind)} confirm={s.give(r.name)} silent
            action={async () => {
              const res = await claimReward(view.id, r.id, key.current);
              if (!res.ok) return res;
              freshKey();
              finished(s.given(r.name), res.data);
              return { ok: true, data: s.given(r.name) };
            }} />
        </div>
      ))}
      <Problem text={error?.message ?? null} />
      {needsApproval ? (
        <section className="grid gap-3">
          {manager ? <PinPad label={s.approvePin(manager.name)} busy={busy} onPin={(pin) => give({ staffId: manager.id, pin })} />
            : managers.map((m) => <button key={m.id} className={plain + " w-full"} onClick={() => setManager(m)}>{s.approve(m.name)}</button>)}
          <button className={btn + "underline"} onClick={() => { setManager(null); setError(null); }}>{t.common.cancel}</button>
        </section>
      ) : (
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); give(); }}>
          {ask && (<>
            <label className="block text-lg font-bold">{ask}<input name="amount" inputMode="decimal" autoComplete="off" required value={amount} onChange={(e) => { setAmount(e.target.value); freshKey(); }} className="mt-1 block w-full border-2 border-[#15171c] p-3 text-3xl font-bold" /></label>
            <div className="flex flex-wrap gap-2" role="group" aria-label={s.quick}>{picks(config).map((p) => (
              <button key={p} type="button" className={plain + " min-w-20 flex-1"} aria-pressed={amount === p} onClick={() => { setAmount(p); freshKey(); }}>{config.type === "spend_points" ? `₱${Number(p).toLocaleString("en-PH")}` : `${p} ${config.type === "quantity_stamp" ? config.unitLabel : ""}`}</button>
            ))}</div>
          </>)}
          <button className={primary + " min-h-20 w-full text-2xl"} disabled={busy}><Icon name="plus" className="size-8" />{busy ? t.common.working : s.add(view.kind)}</button>
        </form>
      )}
      <details className="border-t-2 pt-3"><summary className="flex min-h-12 cursor-pointer items-center gap-2 text-lg font-bold"><Icon name="undo" />{s.fix}</summary>
        <h3 className="mt-3 font-bold">{s.recentEntries}</h3>
        <ul className="mb-3 divide-y">{view.log.slice(0, 5).map((e) => (
          <li key={e.id} className="flex min-h-12 items-center justify-between gap-3 py-1"><span>{entry(e)}</span>
            {person.role === "manager" && card.undoable.includes(e.id) && (
              <ConfirmButton label={s.undo} icon="undo" title={s.undoTitle} text={s.undoText(entry(e))} confirm={s.undo} reasons={[...s.reasons, ""]} reasonLabel={s.undoWhy} silent
                action={async (why) => {
                  const res = await undo(view.id, e.id, why, key.current);
                  if (!res.ok) return res;
                  freshKey();
                  finished(s.undone, res.data);
                  return { ok: true, data: s.undone };
                }} />
            )}</li>))}</ul>
        {person.role !== "manager" && <p className="mb-3 text-[15px]">{s.onlyManagers}</p>}
        {link ? <div className="grid gap-2"><p className="font-bold">{s.moveReady}</p><p>{s.moveScan}</p><div className="mx-auto w-64"><Qr value={link} label={s.moveCode} /></div></div>
          : <ConfirmButton look="outline" tone="normal" icon="phone" className="w-full" label={s.move} title={s.moveTitle} text={s.moveText} confirm={s.moveConfirm} silent
              action={async () => {
                const res = await moveCard(view.id);
                if (!res.ok) return res;
                setLink(location.origin + res.data);
                return { ok: true, data: s.moveReady };
              }} />}
      </details>
    </main>
  );
}
