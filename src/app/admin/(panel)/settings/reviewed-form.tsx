"use client";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/empty";
import { outline, solid } from "@/components/ui/styles";
import { useToast } from "@/components/ui/toast";
import { useT } from "@/i18n/client";
import type { Result } from "@/lib/action";

type Props = { preview: (f: FormData) => Promise<Result<string[]>>; save: (f: FormData) => Promise<Result<string>>; submit: string; clear?: boolean; children: ReactNode };

/** A settings form that first says how many shops a change touches. With none, it saves straight away. */
export function ReviewedForm({ preview, save, submit, clear, children }: Props) {
  const t = useT();
  const g = t.features.admin;
  const toast = useToast();
  const [waiting, setWaiting] = useState<{ data: FormData; form: HTMLFormElement; lines: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const finish = async (data: FormData, form: HTMLFormElement) => {
    const r = await save(data);
    setWaiting(null);
    if (!r.ok) return setError(r.message);
    toast(r.data);
    if (clear) form.reset();
  };
  const go = (work: () => Promise<void>) => start(async () => {
    setError(null);
    try { await work(); } catch { setWaiting(null); setError(t.common.noConnection); }
  });
  const check = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form);
    go(async () => {
      const r = await preview(data);
      if (!r.ok) return setError(r.message);
      if (r.data.length) setWaiting({ data, form, lines: r.data });
      else await finish(data, form);
    });
  };
  return (
    <form onSubmit={check} className="grid gap-4">
      {children}
      {error && <Notice ok={false}>{error}</Notice>}
      <button className={solid + " justify-self-start"} disabled={busy}>{busy ? t.common.working : submit}</button>
      <Dialog open={!!waiting} onClose={() => setWaiting(null)} title={g.reviewTitle}>
        <ul className="grid list-disc gap-1 pl-6 text-lg">{waiting?.lines.map((l) => <li key={l}>{l}</li>)}</ul>
        <p>{g.kept}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={outline} onClick={() => setWaiting(null)}>{t.common.cancel}</button>
          <button type="button" className={solid} disabled={busy} onClick={() => waiting && go(() => finish(waiting.data, waiting.form))}>{busy ? t.common.working : g.goAhead}</button>
        </div>
      </Dialog>
    </form>
  );
}
