import { redirect } from "next/navigation";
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
  return factor
    ? <Frame title="Enter your code"><p>Open your authenticator app and type the 6-digit code for Konek+.</p><CodeForm factorId={factor.id} /></Frame>
    : <Frame title="Protect your admin account"><EnrollForm /></Frame>;
}
