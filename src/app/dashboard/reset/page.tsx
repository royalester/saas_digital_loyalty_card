import Link from "next/link";
import { connection } from "next/server";
import { Notice } from "@/components/ui/empty";
import { getT } from "@/i18n/server";
import { solid } from "@/components/ui/styles";
import { resetPassword } from "../account-actions";
import { Frame } from "../frame";
import { ActionForm, Field } from "../ui";

export const metadata = { title: "Choose a new password" };
type Search = { code?: string; token_hash?: string; type?: string; error?: string; error_code?: string };

/** The link in the reset email lands here. Opening the page changes nothing, so email scanners that open links can't use up the link. */
export default async function Reset({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const [a, q] = [(await getT()).owner.account, await searchParams];
  const tokenHash = q.type === "recovery" ? q.token_hash : undefined;
  if (q.error || q.error_code || (!q.code && !tokenHash)) {
    return (
      <Frame title={a.badLinkTitle}>
        <Notice ok={false}>{a.badLinkText}</Notice>
        <Link className={solid + " justify-self-start"} href="/dashboard/forgot">{a.askAgain}</Link>
      </Frame>
    );
  }
  return (
    <Frame title={a.resetTitle}>
      <ActionForm action={resetPassword} submit={a.saveNew} icon="lock">
        {q.code && <input type="hidden" name="code" value={q.code} />}
        {tokenHash && <input type="hidden" name="token_hash" value={tokenHash} />}
        <Field label={a.newPassword} name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required hint={a.passwordHint} />
        <Field label={a.again} name="again" type="password" autoComplete="new-password" minLength={10} maxLength={72} required />
      </ActionForm>
      <p className="text-[15px] text-[#4b4f59]">{a.sameDevice}</p>
    </Frame>
  );
}
