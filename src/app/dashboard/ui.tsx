"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useState, useTransition, type InputHTMLAttributes, type ReactNode } from "react";
import type { Result } from "@/lib/action";
import type { FormState } from "./actions";
import { solid } from "./styles";

const tabs = [["", "Overview"], ["/rewards", "Rewards"], ["/design", "Card design"], ["/customers", "Customers"], ["/team", "Team"], ["/billing", "Plan"]] as const;
export function Tabs() {
  const path = usePathname();
  return (
    <nav aria-label="Dashboard" className="flex overflow-x-auto">
      {tabs.map(([to, label]) => {
        const here = path === `/dashboard${to}`;
        return <Link key={to} href={`/dashboard${to}`} aria-current={here ? "page" : undefined} className={`flex-none border-b-4 px-4 py-3 font-bold ${here ? "border-[#d3202b]" : "border-transparent"}`}>{label}</Link>;
      })}
    </nav>
  );
}
export const Message = ({ state }: { state: FormState }) =>
  state && <p role={state.ok ? "status" : "alert"} className={`p-3 font-bold ${state.ok ? "bg-[#ffd52e]" : "border-2 border-[#a30f1d] text-[#a30f1d]"}`}>{state.ok ? state.data : state.message}</p>;

export function ActionForm({ action, submit, children }: { action: (s: FormState, f: FormData) => Promise<FormState>; submit: string; children: ReactNode }) {
  const [state, run, busy] = useActionState(action, null);
  return <form action={run} className="grid gap-4">{children}<Message state={state} /><button className={solid + " justify-self-start"} disabled={busy}>{submit}</button></form>;
}
export function Field({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block font-bold">{label}
      <input {...input} className="mt-1 block min-h-12 w-full border-2 border-[#15171c] bg-white px-3 text-lg font-normal" />
      {hint && <span className="mt-1 block text-[15px] font-normal">{hint}</span>}
    </label>
  );
}
export function ConfirmButton({ label, ask, action }: { label: string; ask: string; action: () => Promise<Result<string>> }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const go = () => { if (confirm(ask)) start(async () => { const r = await action(); setError(r.ok ? null : r.message); }); };
  return (
    <span className="flex flex-col items-end">
      <button className="min-h-11 cursor-pointer px-2 font-bold underline disabled:opacity-50" disabled={busy} onClick={go}>{label}</button>
      {error && <span role="alert" className="max-w-60 text-right text-[15px] text-[#a30f1d]">{error}</span>}
    </span>
  );
}
