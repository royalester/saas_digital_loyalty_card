"use client";
import { useActionState } from "react";
import { useT } from "@/i18n/client";
import { recover } from "../actions";

export function RecoverForm({ slug, code }: { slug: string; code: string }) {
  const t = useT().customer.join;
  const [error, submit, pending] = useActionState(recover.bind(null, slug, code), null);
  return <form action={submit} className="frm"><h1>{t.recoverTitle}</h1><p>{t.recoverText}</p>{error && <p className="err" role="alert">{error.message}</p>}<button className="btn" disabled={pending}>{pending ? t.opening : t.recoverButton}</button></form>;
}
