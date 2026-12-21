"use client";
import { useActionState } from "react";
import { recover } from "../actions";

export function RecoverForm({ slug, code }: { slug: string; code: string }) {
  const [error, submit, pending] = useActionState(recover.bind(null, slug, code), null);
  return <form action={submit} className="frm"><h1>Move your card to this phone</h1><p>It will stop working on your old phone.</p>{error && <p className="err" role="alert">{error.message}</p>}<button className="btn" disabled={pending}>Move my card</button></form>;
}
