"use client";
import { useRef, useState, useTransition } from "react";
import { Qr } from "@/components/qr";
import type { Result } from "@/lib/action";
import { claimReward, findByCode, findByPhone, giveUnits, moveCard, signOut, undo, type StaffCard } from "./actions";
import { Scanner } from "./scanner";
import { btn, PinPad, plain, primary, Problem, type Person } from "./sign-in";

export function Counter({ shop, person, managers }: { shop: string; person: Person; managers: Person[] }) {
  const [card, setCard] = useState<StaffCard | null>(null);
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [manager, setManager] = useState<Person | null>(null);
  const [busy, start] = useTransition();
  // One key per action. A retry after a lost connection reuses it, so nothing is counted twice.
  const key = useRef("");
  const freshKey = () => { key.current = crypto.randomUUID(); };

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
        setError({ code: "offline", message: "No connection. Try again; it won't be counted twice." });
      }
    });
  }
  const show = (c: StaffCard) => { setCard(c); setAmount(""); setDone(null); setLink(null); setManager(null); };
  const reset = () => { setCard(null); setError(null); setDone(null); setLink(null); setManager(null); setPhone(""); };

  if (!card)
    return (
      <main className="mx-auto max-w-md space-y-4 p-4">
        <header className="flex items-center justify-between gap-3"><div><h1 className="text-xl font-extrabold">{shop}</h1><p>{person.name}</p></div><button className={btn + "underline"} onClick={() => signOut()}>Sign out</button></header>
        <Problem text={error?.message ?? null} />
        <Scanner onCode={(t) => act(() => findByCode(t), show)} />
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); act(() => findByPhone(phone), show); }}>
          <input aria-label="Customer's mobile number" type="tel" placeholder="0917 555 0142" value={phone} onChange={(e) => setPhone(e.target.value)} className="min-w-0 flex-1 border-2 border-[#15171c] px-3 text-lg" />
          <button className={primary} disabled={busy}>Find</button>
        </form>
      </main>
    );

  const { view, config } = card;
  const ask = config.type === "quantity_stamp" ? `How many ${config.unitLabel}?` : config.type === "spend_points" ? "Amount paid (₱)" : null;
  const give = (m?: { staffId: string; pin: string }) =>
    act(() => giveUnits({ membershipId: view.id, key: key.current, amount: ask ? amount : "", manager: m }), (d) => { show(d.card); setDone(`Added ${d.units} ${view.kind}`); });
  const needsApproval = error?.code === "needs_approval" || manager;

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pb-10">
      <button className={btn + "px-0 underline"} onClick={reset}>Next customer</button>
      <div className="flex items-end justify-between gap-4"><div><h1 className="text-3xl font-extrabold leading-tight">{view.customer}</h1><p>{card.phone}{view.tier && ` · ${view.tier}`}</p></div>
        <p className="text-right leading-none"><strong className="block text-6xl font-extrabold tabular-nums" data-testid="balance">{view.balance}</strong>{view.kind}</p></div>
      {done && <p role="status" className="bg-[#ffd52e] p-4 text-xl font-extrabold">{done}</p>}
      <Problem text={error?.message ?? null} />
      {needsApproval ? (
        <section className="space-y-3">
          {manager ? <PinPad label={`${manager.name}, enter your PIN to approve`} busy={busy} onPin={(pin) => give({ staffId: manager.id, pin })} />
            : managers.map((m) => <button key={m.id} className={plain + " w-full"} onClick={() => setManager(m)}>Approve as {m.name}</button>)}
          <button className={btn + "underline"} onClick={() => { setManager(null); setError(null); }}>Cancel</button>
        </section>
      ) : (<>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); give(); }}>
          {ask && <label className="block text-lg font-bold">{ask}<input name="amount" inputMode="decimal" autoComplete="off" required value={amount} onChange={(e) => { setAmount(e.target.value); freshKey(); }} className="mt-1 block w-full border-2 border-[#15171c] p-3 text-3xl font-bold" /></label>}
          <button className={primary + " w-full text-2xl"} disabled={busy}>{view.kind === "points" ? "Add points" : "Add stamp"}</button>
        </form>
        {view.ready.map((r) => <button key={r.id} className={btn + "w-full bg-[#ffd52e]"} disabled={busy} onClick={() => { if (confirm(`Give ${r.name}? This uses ${r.cost} ${view.kind}.`)) act(() => claimReward(view.id, r.id, key.current), (c) => { show(c); setDone(`${r.name} given`); }); }}>Give {r.name} ({r.cost})</button>)}
        <details className="border-t-2 pt-3"><summary className="min-h-11 cursor-pointer text-lg font-bold">Fix or move card</summary>
          <ul className="my-3 divide-y">{[...view.visits].reverse().map((v) => (
            <li key={v.id} className="flex min-h-12 items-center justify-between gap-3"><span>{v.date} · {v.detail} · {v.units}</span>
              {person.role === "manager" && card.undoable.includes(v.id) && <button className="min-h-11 font-bold underline" onClick={() => { const why = prompt("Why are you undoing this?"); if (why) act(() => undo(view.id, v.id, why, key.current), (c) => { show(c); setDone("Undone"); }); }}>Undo</button>}</li>))}</ul>
          {link ? <div className="space-y-2"><p>Ask the customer to scan this with their new phone. It works once, for 10 minutes.</p><div className="mx-auto w-64"><Qr value={link} label="Card transfer code" /></div></div>
            : <button className={plain + " w-full"} disabled={busy} onClick={() => { if (confirm("Have you checked that this is really the customer?")) act(() => moveCard(view.id), (p) => setLink(location.origin + p)); }}>Move card to a new phone</button>}
        </details>
      </>)}
    </main>
  );
}
