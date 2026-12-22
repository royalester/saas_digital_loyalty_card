import Link from "next/link";
import { connection } from "next/server";
import { getT } from "@/i18n/server";
import { samplesAllowed } from "@/modules/tenants/samples";
import { signIn } from "../account-actions";
import { Frame } from "../frame";
import { ActionForm, Field } from "../ui";

export const metadata = { title: "Owner sign in" };
export default async function SignIn() {
  await connection();
  const a = (await getT()).owner.account;
  if (samplesAllowed()) return <Frame title={a.signInTitle}><p className="text-lg">{a.localText}</p><Link className="font-bold underline" href="/demo">{a.localLink}</Link></Frame>;
  return (
    <Frame title={a.signInTitle}>
      <ActionForm action={signIn} submit={a.signIn}><Field label={a.email} name="email" type="email" autoComplete="email" required /><Field label={a.password} name="password" type="password" autoComplete="current-password" required /></ActionForm>
      <p><Link className="font-bold underline" href="/dashboard/forgot">{a.forgot}</Link></p>
      <p>{a.haveInvite} <Link className="font-bold underline" href="/dashboard/sign-up">{a.create}</Link></p>
    </Frame>
  );
}
