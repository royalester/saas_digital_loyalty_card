"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Qr } from "@/components/qr";
import { newPin, pairingLink, type FormState } from "../../actions";
import { solid } from "../../styles";
import { Field, Message } from "../../ui";

export function ConnectPhone({ branches }: { branches: { id: string; name: string }[] }) {
  const router = useRouter();
  const [link, setLink] = useState<string | null>(null);
  const [state, setState] = useState<FormState>(null);
  const [busy, start] = useTransition();
  if (link)
    return (
      <div className="grid gap-3"><p><b>Scan this with the counter phone&apos;s camera.</b> It works once, for 15 minutes.</p>
        <div className="w-64"><Qr value={link} label="Phone connection code" /></div>
        <p>Using this device at the counter? <a className="font-bold underline" href={link}>Connect it here</a></p>
        <button className={solid + " justify-self-start"} onClick={() => { setLink(null); router.refresh(); }}>Done</button></div>
    );
  const submit = (f: FormData) => start(async () => {
    const r = await pairingLink(String(f.get("branch")), String(f.get("name")));
    if (r.ok) setLink(location.origin + r.data); else setState(r);
  });
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}>
      <Field label="Phone name" name="name" defaultValue="Counter phone" maxLength={40} required />
      {branches.length > 1 ? <label className="font-bold">Branch<select name="branch" className="mt-1 block min-h-12 w-full border-2 border-[#15171c] px-3 text-lg font-normal">{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        : <input type="hidden" name="branch" value={branches[0]?.id} />}
      <Message state={state} /><button className={solid + " justify-self-start"} disabled={busy}>Connect a phone</button>
    </form>
  );
}
export function PinReset({ id, name }: { id: string; name: string }) {
  const change = async () => {
    const pin = prompt(`New 4-digit PIN for ${name}`);
    if (!pin) return;
    const r = await newPin(id, pin);
    alert(r.ok ? r.data : r.message);
  };
  return <button className="min-h-11 cursor-pointer px-2 font-bold underline" onClick={change}>New PIN</button>;
}
