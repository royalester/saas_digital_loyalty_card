import Link from "next/link";
import { connection } from "next/server";
import { samplesAllowed } from "@/modules/tenants/samples";
import { signIn } from "../account-actions";
import { Frame } from "../frame";
import { ActionForm, Field } from "../ui";

export const metadata = { title: "Owner sign in" };
export default async function SignIn() {
  await connection();
  if (samplesAllowed()) return <Frame title="Owner sign in"><p className="text-lg">This is the local version, so it uses sample shops.</p><Link className="font-bold underline" href="/demo">Open a sample shop as its owner</Link></Frame>;
  return (
    <Frame title="Owner sign in">
      <ActionForm action={signIn} submit="Sign in"><Field label="Email" name="email" type="email" autoComplete="email" required /><Field label="Password" name="password" type="password" autoComplete="current-password" required /></ActionForm>
      <p>Have an invite code? <Link className="font-bold underline" href="/dashboard/sign-up">Create your account</Link></p>
    </Frame>
  );
}
