import Link from "next/link";
import { getT } from "@/i18n/server";
import { signUp } from "../account-actions";
import { Frame } from "../frame";
import { ActionForm, Field } from "../ui";

export const metadata = { title: "Create your account" };
export default async function SignUp() {
  const t = await getT();
  const a = t.owner.account, l = t.legal;
  return (
    <Frame title={a.signUpTitle}>
      <ActionForm action={signUp} submit={a.createButton}>
        <Field label={a.invite} name="invite" autoComplete="off" required />
        <Field label={a.email} name="email" type="email" autoComplete="email" required />
        <Field label={a.password} name="password" type="password" autoComplete="new-password" minLength={10} required hint={a.passwordHint} />
        <label className="flex min-h-12 items-start gap-3 text-lg"><input type="checkbox" name="terms" required className="mt-1 size-6 flex-none accent-[#15171c]" />
          <span>{a.agree} <a className="font-bold underline" href="/terms" target="_blank">{l.terms.title}</a> {a.and} <a className="font-bold underline" href="/privacy" target="_blank">{l.privacy.title}</a>.</span></label>
      </ActionForm>
      <p>{a.haveAccount} <Link className="font-bold underline" href="/dashboard/sign-in">{a.signInLink}</Link></p>
    </Frame>
  );
}
