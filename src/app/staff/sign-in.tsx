"use client";
import { useState, useTransition } from "react";
import { pair, signIn } from "./actions";

export type Person = { id: string; name: string; role: "staff" | "manager" };
export const btn = "min-h-14 px-5 py-3 text-lg font-bold cursor-pointer disabled:opacity-50 ";
export const primary = btn + "bg-[#15171c] text-white";
export const plain = btn + "border-2 border-[#15171c] bg-white";
export const Problem = ({ text }: { text: string | null }) => (text ? <p role="alert" className="border-2 border-[#a30f1d] p-3 text-lg font-bold text-[#a30f1d]">{text}</p> : null);

export function PinPad({ label, busy, onPin }: { label: string; busy: boolean; onPin: (pin: string) => void }) {
  const [pin, setPin] = useState("");
  const press = (d: string) => {
    if (busy) return;
    const next = (pin + d).slice(0, 4);
    if (next.length < 4) return setPin(next);
    setPin("");
    onPin(next);
  };
  return (
    <div>
      <p className="mb-3 text-lg font-bold">{label}</p>
      <div className="mb-4 flex gap-3" role="status" aria-label={`${pin.length} of 4 digits entered`}>{[0, 1, 2, 3].map((i) => <span key={i} className={`size-5 rounded-full border-2 border-[#15171c] ${i < pin.length ? "bg-[#15171c]" : ""}`} />)}</div>
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button type="button" key={d} className={plain + " text-2xl"} onClick={() => press(d)}>{d}</button>)}
        <span /><button type="button" className={plain + " text-2xl"} onClick={() => press("0")}>0</button>
        <button type="button" className={btn} onClick={() => setPin(pin.slice(0, -1))}>Delete</button>
      </div>
    </div>
  );
}

export function SignIn({ shop, people }: { shop: string; people: Person[] }) {
  const [who, setWho] = useState<Person | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <main className="mx-auto max-w-md space-y-5 p-5">
      <h1 className="text-3xl font-extrabold">{shop}</h1>
      <Problem text={error} />
      {who ? (<>
        <PinPad label={`${who.name}, enter your PIN`} busy={busy} onPin={(pin) => start(async () => { const r = await signIn(who.id, pin); if (r && !r.ok) setError(r.message); })} />
        <button className={btn + "underline"} onClick={() => { setWho(null); setError(null); }}>Not {who.name}?</button>
      </>) : (<>
        <p className="text-lg">Who&apos;s at the counter?</p>
        <div className="grid gap-2">{people.map((p) => <button key={p.id} className={plain + " text-left"} onClick={() => setWho(p)}>{p.name}</button>)}</div>
      </>)}
    </main>
  );
}

export function PairForm({ code }: { code: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-6">
      <h1 className="text-3xl font-extrabold">Use this phone at the counter?</h1>
      <p className="text-lg">Staff will be able to give stamps from it. The owner can disconnect it any time.</p>
      <Problem text={error} />
      <button className={primary} disabled={busy} onClick={() => start(async () => { const r = await pair(code); if (r && !r.ok) setError(r.message); })}>Connect this phone</button>
    </main>
  );
}
