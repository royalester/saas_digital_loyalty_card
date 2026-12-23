"use server";
import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { run } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/lib/owner-session";
import { limit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/session";
import { accountAdmin, authClient, isInvited } from "@/lib/supabase";
import { hashSecret } from "@/lib/tokens";
import { shopsOf } from "@/modules/owners/service";
import { createShop } from "@/modules/tenants/service";
import { legal } from "@/config/brand";
import type { FormState } from "./actions";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
const sameCode = (a: string, b: string) => timingSafeEqual(Buffer.from(hashSecret(a)), Buffer.from(hashSecret(b)));

export async function signIn(_: FormState, f: FormData): Promise<FormState> {
  const r = await run(async () => {
    const input = z.object({ email, password: z.string().min(1, "Enter your password.").max(200) }).parse(Object.fromEntries(f));
    await limit("owner-ip", await clientIp(), 30, 900);
    await limit("owner-email", input.email, 10, 900);
    const { auth } = await authClient();
    const { data, error } = await auth.signInWithPassword(input);
    const allowed = !error && isInvited(data.user);
    if (!error && !allowed) await auth.signOut({ scope: "local" });
    if (!allowed) throw new AppError("sign_in", "That email and password don't match an account.");
    return "";
  });
  if (r.ok) redirect("/dashboard");
  return r;
}

/** Pilot sign-up. The invite code stands in for email confirmation until an email service is connected. */
export async function signUp(_: FormState, f: FormData): Promise<FormState> {
  const r = await run(async () => {
    await limit("sign-up", await clientIp(), 10, 3600);
    const input = z.object({ email, password: z.string().min(10, "Use at least 10 characters for your password.").max(72), invite: z.string().trim(),
      terms: z.literal("on", "Please agree to the Terms and Privacy notice.") }).parse(Object.fromEntries(f));
    const code = process.env.INVITE_CODE;
    if (!code || !sameCode(input.invite, code)) throw new AppError("invite", "That invite code isn't right. Ask Konek+ for one.");
    const { error } = await accountAdmin().auth.admin.createUser({ email: input.email, password: input.password, email_confirm: true, app_metadata: { invited: true, termsVersion: legal.termsVersion, noticeVersion: legal.noticeVersion, termsAcceptedAt: new Date().toISOString() } });
    if (error?.code === "email_exists") throw new AppError("email_exists", "This email already has an account. Sign in instead.");
    if (error?.code === "weak_password") throw new AppError("weak_password", "Choose a stronger password.");
    if (error) throw error;
    const signedIn = await (await authClient()).auth.signInWithPassword({ email: input.email, password: input.password });
    if (signedIn.error) throw signedIn.error;
    return "";
  });
  if (r.ok) redirect("/dashboard/new");
  return r;
}

export async function openShop(_: FormState, f: FormData): Promise<FormState> {
  const userId = await requireUser();
  const r = await run(async () => {
    await limit("new-shop", userId, 5, 3600);
    // Pressing the button twice must not make two shops.
    if (!(await shopsOf(userId)).length) await createShop({ name: String(f.get("name") ?? ""), shopType: String(f.get("shopType")) as never, ownerUserId: userId });
    return "";
  });
  if (r.ok) redirect("/dashboard/team");
  return r;
}
