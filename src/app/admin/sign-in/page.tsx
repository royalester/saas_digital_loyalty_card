import Link from "next/link";
import { connection } from "next/server";
import { samplesAllowed } from "@/modules/tenants/samples";
import { Frame } from "../../dashboard/frame";
import { ActionForm, Field } from "../../dashboard/ui";
import { adminSignIn } from "../actions";

export const metadata = { title: "Admin sign in" };
export default async function AdminSignIn() {
  await connection();
  if (samplesAllowed()) return <Frame title="Admin sign in"><p className="text-lg">This is the local version.</p><Link className="font-bold underline" href="/demo">Open the admin panel from the sample page</Link></Frame>;
  return (
    <Frame title="Admin sign in">
      <ActionForm action={adminSignIn} submit="Continue"><Field label="Email" name="email" type="email" autoComplete="username" required /><Field label="Password" name="password" type="password" autoComplete="current-password" required /></ActionForm>
      <p>Next you&apos;ll enter a code from your authenticator app.</p>
    </Frame>
  );
}
