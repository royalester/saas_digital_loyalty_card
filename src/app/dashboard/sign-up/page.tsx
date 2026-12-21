import Link from "next/link";
import { signUp } from "../account-actions";
import { Frame } from "../frame";
import { ActionForm, Field } from "../ui";

export const metadata = { title: "Create your account" };
export default function SignUp() {
  return (
    <Frame title="Create your account">
      <ActionForm action={signUp} submit="Create account">
        <Field label="Invite code" name="invite" autoComplete="off" required />
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters." />
      </ActionForm>
      <p>Already have an account? <Link className="font-bold underline" href="/dashboard/sign-in">Sign in</Link></p>
    </Frame>
  );
}
