"use client";
import { useActionState } from "react";
import { useT } from "@/i18n/client";
import type { Theme } from "@/themes/types";
import { join } from "./actions";

/** The design supplies its own heading and labels; the parts around them follow the visitor's language. */
export function JoinForm({ slug, text, privacy }: { slug: string; text: Omit<Theme["joinText"], "privacy">; privacy: string }) {
  const t = useT().customer.join;
  const [error, submit, pending] = useActionState(join.bind(null, slug), null);
  return (
    <form action={submit} className="frm">
      <h1>{text.title}</h1>
      <label className="fld"><b>{text.name}</b><input type="text" name="name" autoComplete="given-name" maxLength={60} required /></label>
      <label className="fld"><b>{text.phone}</b><input type="tel" name="phone" autoComplete="tel" inputMode="tel" placeholder="0917 555 0142" required /></label>
      <label className="ok"><input type="checkbox" name="privacy" required /><span>{privacy} <a href={`/privacy?shop=${encodeURIComponent(slug)}`} target="_blank">{t.privacy}</a></span></label>
      <label className="ok"><input type="checkbox" name="marketing" /><span>{t.offers}</span></label>
      {error && <p className="err" role="alert">{error.message}</p>}
      <button className="btn" disabled={pending}>{pending ? t.opening : text.submit}</button>
    </form>
  );
}
