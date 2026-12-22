"use client";
import Image from "next/image";
import { useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { ActionForm, Field } from "../../dashboard/ui";
import { solid } from "../../dashboard/styles";
import { startEnroll, verifyCode } from "../actions";

export function CodeForm({ factorId }: { factorId: string }) {
  const t = useT().admin.account;
  return (
  <ActionForm action={verifyCode} submit={t.continue}>
    <input type="hidden" name="factorId" value={factorId} />
    <Field label={t.code} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus />
  </ActionForm>
  );
}

export function EnrollForm() {
  const t = useT().admin.account;
  const [busy, start] = useTransition();
  const [setup, setSetup] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!setup) return (<>
    <p>{t.protectText}</p>
    <button className={solid + " justify-self-start"} disabled={busy} onClick={() => start(async () => { const r = await startEnroll(); if (r.ok) setSetup(r.data); else setError(r.message); })}>{t.setUp}</button>
    {error && <p role="alert" className="border-2 border-[#a30f1d] p-3 font-bold text-[#a30f1d]">{error}</p>}
  </>);
  return (<>
    <ol className="list-decimal space-y-2 pl-6">{t.scanSteps.map((x) => <li key={x}>{x}</li>)}</ol>
    <Image src={setup.qr} alt={t.setupCode} width={200} height={200} unoptimized className="border-2 bg-white p-2" />
    <p className="text-[15px]">{t.cantScan} <code className="break-all font-bold">{setup.secret}</code></p>
    <CodeForm factorId={setup.factorId} />
  </>);
}
