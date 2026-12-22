import Link from "next/link";
import { getT } from "@/i18n/server";
import { signUp } from "../account-actions";
import { Frame } from "../frame";
import { ActionForm, Field } from "../ui";

export const metadata = { title: "Create your account" };
export default async function SignUp() {
  const a = (await getT()).owner.account;
  return (
    <Frame title={a.signUpTitle}>
      <ActionForm action={signUp} submit={a.createButton}>
        <Field label={a.invite} name="invite" autoComplete="off" required />
        <Field label={a.email} name="email" type="email" autoComplete="email" required />
        <Field label={a.password} name="password" type="password" autoComplete="new-password" minLength={10} required hint={a.passwordHint} />
      </ActionForm>
      <p>{a.haveAccount} <Link className="font-bold underline" href="/dashboard/sign-in">{a.signInLink}</Link></p>
    </Frame>
  );
}
