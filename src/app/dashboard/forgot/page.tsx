import Link from "next/link";
import { connection } from "next/server";
import { getT } from "@/i18n/server";
import { samplesAllowed } from "@/modules/tenants/samples";
import { forgotPassword } from "../account-actions";
import { Frame } from "../frame";
import { ActionForm, Field } from "../ui";

export const metadata = { title: "Reset your password" };
export default async function Forgot() {
  await connection();
  const a = (await getT()).owner.account;
  if (samplesAllowed()) return <Frame title={a.forgotTitle}><p className="text-lg">{a.localText}</p><Link className="font-bold underline" href="/demo">{a.localLink}</Link></Frame>;
  return (
    <Frame title={a.forgotTitle}>
      <p className="text-lg">{a.forgotText}</p>
      <ActionForm action={forgotPassword} submit={a.sendLink} icon="mail" clear>
        <Field label={a.email} name="email" type="email" autoComplete="email" required />
      </ActionForm>
      <p><Link className="font-bold underline" href="/dashboard/sign-in">{a.backToSignIn}</Link></p>
    </Frame>
  );
}
