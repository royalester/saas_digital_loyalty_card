import { redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { currentAdmin } from "@/lib/admin-session";
import { authClient } from "@/lib/supabase";
import { Frame } from "../../dashboard/frame";
import { CodeForm, EnrollForm } from "./forms";

export const metadata = { title: "Admin code" };
export default async function Verify() {
  const a = await currentAdmin();
  if (!a) redirect("/admin/sign-in");
  if (a !== "verify") redirect("/admin");
  const { data } = await (await authClient()).auth.mfa.listFactors();
  const factor = data?.totp[0]; // verified factors only
  const t = (await getT()).admin.account;
  return factor
    ? <Frame title={t.codeTitle}><p>{t.codeText}</p><CodeForm factorId={factor.id} /></Frame>
    : <Frame title={t.protectTitle}><EnrollForm /></Frame>;
}
