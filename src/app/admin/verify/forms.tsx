"use client";
import Image from "next/image";
import { useState, useTransition } from "react";
import { ActionForm, Field } from "../../dashboard/ui";
import { solid } from "../../dashboard/styles";
import { startEnroll, verifyCode } from "../actions";

export const CodeForm = ({ factorId }: { factorId: string }) => (
  <ActionForm action={verifyCode} submit="Continue">
    <input type="hidden" name="factorId" value={factorId} />
    <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus />
  </ActionForm>
);

export function EnrollForm() {
  const [busy, start] = useTransition();
  const [setup, setSetup] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!setup) return (<>
    <p>Admin accounts need a second step, so a stolen password alone can&apos;t get in. Install Google Authenticator, Microsoft Authenticator or a similar app on your phone first.</p>
    <button className={solid + " justify-self-start"} disabled={busy} onClick={() => start(async () => { const r = await startEnroll(); if (r.ok) setSetup(r.data); else setError(r.message); })}>Set up the app</button>
    {error && <p role="alert" className="border-2 border-[#a30f1d] p-3 font-bold text-[#a30f1d]">{error}</p>}
  </>);
  return (<>
    <ol className="list-decimal space-y-2 pl-6"><li>In the app, add an account and scan this code.</li><li>Type the 6-digit code it shows.</li></ol>
    <Image src={setup.qr} alt="Authenticator setup code" width={200} height={200} unoptimized className="border-2 bg-white p-2" />
    <p className="text-[15px]">Can&apos;t scan? Enter this key instead: <code className="break-all font-bold">{setup.secret}</code></p>
    <CodeForm factorId={setup.factorId} />
  </>);
}
