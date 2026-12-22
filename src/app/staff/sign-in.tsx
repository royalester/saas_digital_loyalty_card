"use client";
import { useState, useTransition, type ReactNode } from "react";
import { HelpMenu } from "@/components/ui/help-menu";
import { Icon } from "@/components/ui/icon";
import { LangSwitch } from "@/components/ui/lang-switch";
import { useT } from "@/i18n/client";
import { pair, signIn } from "./actions";

export type Person = { id: string; name: string; role: "staff" | "manager" };
export const btn = "inline-flex min-h-14 items-center justify-center gap-2 px-5 py-3 text-lg font-bold cursor-pointer disabled:opacity-50 ";
export const primary = btn + "bg-[#15171c] text-white";
export const plain = btn + "border-2 border-[#15171c] bg-white";
export const Problem = ({ text }: { text: string | null }) => (text ? <p role="alert" className="flex items-start gap-2 border-2 border-[#a30f1d] p-3 text-lg font-bold text-[#a30f1d]"><Icon name="warn" className="mt-1" />{text}</p> : null);

export function PinPad({ label, busy, onPin }: { label: string; busy: boolean; onPin: (pin: string) => void }) {
  const t = useT();
  const [pin, setPin] = useState("");
  const press = (d: string) => {
    if (busy) return;
    const next = (pin + d).slice(0, 4);
    if (next.length < 4) return setPin(next);
    setPin("");
    onPin(next);
  };
  return (
    <div onKeyDown={(e) => { if (/^\d$/.test(e.key)) press(e.key); if (e.key === "Backspace") setPin(pin.slice(0, -1)); }}>
      <p className="mb-3 text-lg font-bold">{label}</p>
      <div className="mb-4 flex gap-3" role="status" aria-label={t.staff.pinProgress(pin.length)}>{[0, 1, 2, 3].map((i) => <span key={i} className={`size-5 rounded-full border-2 border-[#15171c] ${i < pin.length ? "bg-[#15171c]" : ""}`} />)}</div>
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button type="button" key={d} className={plain + " text-2xl disabled:opacity-50"} disabled={busy} onClick={() => press(d)}>{d}</button>)}
        <span /><button type="button" className={plain + " text-2xl disabled:opacity-50"} disabled={busy} onClick={() => press("0")}>0</button>
        <button type="button" className={btn} onClick={() => setPin(pin.slice(0, -1))}>{t.staff.del}</button>
      </div>
    </div>
  );
}

export const StaffBar = ({ shop, children }: { shop: string; children?: ReactNode }) => (
  <header className="flex items-center gap-1 border-b-2 border-[#15171c] pb-2">
    <h1 className="min-w-0 flex-1 truncate text-xl font-extrabold">{shop}</h1>{children}<HelpMenu role="staff" tourHref="/staff" className="max-[399px]:px-1 max-[399px]:[&_svg]:hidden" /><LangSwitch className="max-[399px]:px-1 max-[399px]:[&_svg]:hidden" />
  </header>
);

export function SignIn({ shop, people }: { shop: string; people: Person[] }) {
  const t = useT();
  const [who, setWho] = useState<Person | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <main className="mx-auto max-w-md space-y-5 p-4">
      <StaffBar shop={shop} />
      <Problem text={error} />
      {who ? (<>
        <PinPad label={t.staff.enterPin(who.name)} busy={busy} onPin={(pin) => start(async () => {
          try { const r = await signIn(who.id, pin); if (r && !r.ok) setError(r.message); } catch { setError(t.staff.noConnection); }
        })} />
        <button className={btn + "underline"} onClick={() => { setWho(null); setError(null); }}>{t.staff.notMe(who.name)}</button>
      </>) : (<>
        <div><h2 className="text-2xl font-extrabold">{t.staff.who}</h2><p className="text-lg">{t.staff.whoHint}</p></div>
        <div className="grid gap-2">{people.map((p) => <button key={p.id} className={plain.replace("justify-center", "justify-start") + " text-left"} onClick={() => setWho(p)}><Icon name="person" />{p.name}</button>)}</div>
      </>)}
    </main>
  );
}

export function PairForm({ code }: { code: string }) {
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-6">
      <div className="justify-self-end"><LangSwitch /></div>
      <h1 className="text-3xl font-extrabold">{t.staff.pair.title}</h1>
      <p className="text-lg">{t.staff.pair.text}</p>
      <Problem text={error} />
      <button className={primary} disabled={busy} onClick={() => start(async () => { const r = await pair(code); if (r && !r.ok) setError(r.message); })}><Icon name="phone" />{t.staff.pair.button}</button>
    </main>
  );
}
