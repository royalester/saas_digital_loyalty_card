"use client";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { Qr } from "@/components/qr";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { outline, quiet, solid } from "@/components/ui/styles";
import { useT } from "@/i18n/client";
import { newPin, pairingLink, type FormState } from "../../actions";
import { Field, Message, Select } from "../../ui";

export function ConnectPhone({ branches }: { branches: { id: string; name: string }[] }) {
  const m = useT().owner.team;
  const t = useT();
  const router = useRouter();
  const [link, setLink] = useState<string | null>(null);
  const [state, setState] = useState<FormState>(null);
  const [busy, start] = useTransition();
  if (link)
    return (
      <div className="grid gap-3"><p><b>{m.scanThis}</b> {m.scanOnce}</p>
        <div className="w-64"><Qr value={link} label={m.code} /></div>
        <p>{m.useHere} <a className="font-bold underline" href={link}>{m.connectHere}</a></p>
        <button className={solid + " justify-self-start"} onClick={() => { setLink(null); router.refresh(); }}>{t.common.done}</button></div>
    );
  const submit = (f: FormData) => start(async () => {
    try {
      const r = await pairingLink(String(f.get("branch")), String(f.get("name")));
      if (r.ok) setLink(location.origin + r.data); else setState(r);
    } catch {
      setState({ ok: false, code: "offline", message: t.common.noConnection });
    }
  });
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}>
      <Field label={m.phoneName} name="name" placeholder={m.phonePlaceholder} maxLength={40} required />
      {branches.length > 1 ? <Select label={m.branch} name="branch">{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
        : <input type="hidden" name="branch" value={branches[0]?.id} />}
      <Message state={state} /><button className={solid + " justify-self-start"} disabled={busy}><Icon name="qr" />{m.connect}</button>
    </form>
  );
}

/** A new PIN in a small dialog, instead of the browser's own prompt box. */
export function PinReset({ id, name }: { id: string; name: string }) {
  const m = useT().owner.team;
  const t = useT();
  const [open, setOpen] = useState(false);
  const [state, run, busy] = useActionState(async (_: FormState, f: FormData) => newPin(id, String(f.get("pin") ?? "")), null);
  return (
    <>
      <button type="button" className={quiet} onClick={() => setOpen(true)}>{m.newPin}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={m.newPinTitle(name)}>
        <form action={run} className="grid gap-4">
          <Field label={m.newPinLabel} name="pin" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" required autoFocus />
          <Message state={state} />
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={outline} onClick={() => setOpen(false)}>{state?.ok ? t.common.close : t.common.cancel}</button>
            {!state?.ok && <button className={solid} disabled={busy}>{busy ? t.common.working : m.savePin}</button>}
          </div>
        </form>
      </Dialog>
    </>
  );
}
