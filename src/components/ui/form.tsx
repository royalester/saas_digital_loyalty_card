"use client";
import { startTransition, useActionState, useEffect, useRef, type FormEvent, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import type { Result } from "@/lib/action";
import { useT } from "@/i18n/client";
import { Notice } from "./empty";
import { Icon, type IconName } from "./icon";
import { field, solid } from "./styles";

export type FormState = Result<string> | null;
export const Message = ({ state }: { state: FormState }) => (state ? <Notice ok={state.ok}>{state.ok ? state.data : state.message}</Notice> : null);

/**
 * A form that shows what happened right above its button. `clear` empties it after it worked, for "add another" forms.
 * React resets a form after its action, even when the server refused it. `keep` leaves every choice and file in place.
 */
export function ActionForm({ action, submit, icon, clear, keep, children }: { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; icon?: IconName; clear?: boolean; keep?: boolean; children: ReactNode }) {
  const t = useT();
  const [state, run, busy] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (clear && state?.ok) form.current?.reset(); }, [clear, state]);
  return (
    <form ref={form} {...(keep ? { onSubmit: (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)); } } : { action: run })} className="grid gap-4">
      {children}<Message state={state} />
      <button className={solid + " justify-self-start"} disabled={busy}>{icon && <Icon name={icon} />}{busy ? t.common.working : submit}</button>
    </form>
  );
}
export function Field({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block font-bold">{label}
      <input {...input} className={field} />
      {hint && <span className="mt-1 block text-[15px] font-normal text-[#4b4f59]">{hint}</span>}
    </label>
  );
}
export function Select({ label, hint, children, ...select }: { label: string; hint?: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="block font-bold">{label}
      <select {...select} className={field}>{children}</select>
      {hint && <span className="mt-1 block text-[15px] font-normal text-[#4b4f59]">{hint}</span>}
    </label>
  );
}
