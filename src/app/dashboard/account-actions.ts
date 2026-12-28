"use server";
import { timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { systemDb } from "@/db/client";
import { platformAdmins } from "@/db/schema";
import { getT } from "@/i18n/server";
import { run } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { requireUser } from "@/lib/owner-session";
import { limit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/session";
import { accountAdmin, authClient, isInvited } from "@/lib/supabase";
import { hashSecret, readReset, RESET_SECONDS, signReset } from "@/lib/tokens";
import { shopsOf } from "@/modules/owners/service";
import { createShop } from "@/modules/tenants/service";
import { legal } from "@/config/brand";
import type { FormState } from "./actions";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
const newPassword = z.string().min(10, "Use at least 10 characters for your password.").max(72);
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
    const input = z.object({ email, password: newPassword, invite: z.string().trim(),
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

const RESET = "konek_reset";
const badLink = () => new AppError("reset_link", "This link has expired or was already used. Ask for a new one.");

/** Emails a reset link. The answer is the same whether or not the email has an account, so no one can use this to check emails. */
export async function forgotPassword(_: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const input = z.object({ email }).parse(Object.fromEntries(f));
    await limit("reset-ip", await clientIp(), 10, 3600);
    await limit("reset-email", input.email, 3, 3600);
    const sent = (await getT()).owner.account.resetSent;
    // Admin accounts have a second sign-in step and are reset by hand, never by email.
    const db = await systemDb();
    const [admin] = await db.select({ id: platformAdmins.userId }).from(platformAdmins).where(sql`lower(${platformAdmins.email}) = ${input.email}`);
    if (admin) return sent;
    const base = process.env.APP_URL || `https://${(await headers()).get("host")}`;
    const { error } = await (await authClient()).auth.resetPasswordForEmail(input.email, { redirectTo: `${base}/dashboard/reset` });
    if (error?.code === "over_email_send_rate_limit") throw new AppError("email_limit", "We're sending too many emails right now. Try again in an hour.");
    if (error) throw error;
    return sent;
  });
}

/** Sets a new password from a reset link. The link works once; a 15-minute pass then covers retries, such as a password that is too short. */
export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  const r = await run(async () => {
    await limit("reset-set", await clientIp(), 20, 3600);
    const input = z
      .object({ code: z.string().max(1000).optional(), token_hash: z.string().max(1000).optional(), password: newPassword, again: z.string() })
      .refine((v) => v.password === v.again, "The two passwords don't match.")
      .parse(Object.fromEntries(f));
    const jar = await cookies();
    const { auth } = await authClient();
    const pass = jar.get(RESET)?.value;
    let userId = pass ? await readReset(pass) : null;
    if (userId && (await auth.getUser()).data.user?.id !== userId) userId = null;
    if (!userId) {
      const proof = input.token_hash ? await auth.verifyOtp({ type: "recovery", token_hash: input.token_hash }) : input.code ? await auth.exchangeCodeForSession(input.code) : null;
      const user = proof && !proof.error ? proof.data.user : null;
      if (!user) throw badLink();
      if (!isInvited(user)) {
        await auth.signOut({ scope: "local" });
        throw badLink();
      }
      userId = user.id;
      jar.set(RESET, await signReset(userId), { httpOnly: true, secure: true, sameSite: "lax", path: "/dashboard", maxAge: RESET_SECONDS });
    }
    const { error } = await auth.updateUser({ password: input.password });
    if (error?.code === "same_password") throw new AppError("same_password", "Choose a different password from your old one.");
    if (error?.code === "weak_password") throw new AppError("weak_password", "Choose a stronger password.");
    if (error) throw error;
    jar.delete({ name: RESET, path: "/dashboard" });
    return "";
  });
  if (r.ok) redirect("/dashboard?reset=1");
  return r;
}
