import Link from "next/link";
import { connection } from "next/server";
import { getT } from "@/i18n/server";
import { samplesAllowed } from "@/modules/tenants/samples";
import { Frame } from "../../dashboard/frame";
import { ActionForm, Field } from "../../dashboard/ui";
import { adminSignIn } from "../actions";

export const metadata = { title: "Admin sign in" };
export default async function AdminSignIn() {
  await connection();
  const t = await getT();
  const a = t.admin.account;
  if (samplesAllowed()) return <Frame title={a.signInTitle}><p className="text-lg">{a.localText}</p><Link className="font-bold underline" href="/demo">{a.localLink}</Link></Frame>;
  return (
    <Frame title={a.signInTitle}>
      <ActionForm action={adminSignIn} submit={a.continue}><Field label={t.owner.account.email} name="email" type="email" autoComplete="username" required /><Field label={t.owner.account.password} name="password" type="password" autoComplete="current-password" required /></ActionForm>
      <p>{a.nextCode}</p>
    </Frame>
  );
}
