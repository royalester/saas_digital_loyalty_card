"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Dict } from "@/i18n";
import { getLang, getT } from "@/i18n/server";
import type { FeatureKey } from "@/config/features";
import * as offer from "@/modules/features/admin";
import { featureText } from "@/modules/features/service";
import { run, type Result } from "@/lib/action";
import { currentAdmin, requireAdmin, signOutAdmin, type Admin } from "@/lib/admin-session";
import { AppError } from "@/lib/errors";
import { limit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/session";
import { authClient } from "@/lib/supabase";
import * as admin from "@/modules/admin/service";
import { approvePayment, rejectPayment } from "@/modules/billing/service";
import type { FormState } from "../dashboard/actions";

const text = (f: FormData, k: string) => String(f.get(k) ?? "");
type Msg = (m: Dict["admin"]["msg"]) => string;
async function act(message: Msg, work: (a: Admin) => Promise<unknown>): Promise<Result<string>> {
  const a = await requireAdmin();
  const text = message((await getT()).admin.msg);
  const r = await run(async () => { await work(a); return text; });
  if (r.ok) revalidatePath("/admin", "layout");
  return r;
}

/* ---------- Signing in: password, then a code from an authenticator app ---------- */

export async function adminSignIn(_: FormState, f: FormData): Promise<FormState> {
  const r = await run(async () => {
    const input = z.object({ email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")), password: z.string().min(1).max(200) }).parse(Object.fromEntries(f));
    await limit("admin-ip", await clientIp(), 20, 900);
    await limit("admin-email", input.email, 8, 900);
    const { auth } = await authClient();
    const { error } = await auth.signInWithPassword(input);
    if (error || !(await currentAdmin())) {
      if (!error) await auth.signOut({ scope: "local" });
      throw new AppError("sign_in", "That email and password don't match an admin account.");
    }
    return "";
  });
  if (r.ok) redirect("/admin/verify");
  return r;
}

/** First visit: creates the authenticator entry and returns its QR code. Unfinished earlier attempts are removed. */
export async function startEnroll(): Promise<Result<{ factorId: string; qr: string; secret: string }>> {
  if ((await currentAdmin()) !== "verify") return { ok: false, code: "auth", message: "Please sign in again." };
  return run(async () => {
    const { auth } = await authClient();
    const { data: factors } = await auth.mfa.listFactors();
    for (const old of factors?.all.filter((x) => x.factor_type === "totp" && x.status === "unverified") ?? []) await auth.mfa.unenroll({ factorId: old.id });
    const { data, error } = await auth.mfa.enroll({ factorType: "totp", friendlyName: `Konek+ admin ${new Date().toISOString().slice(0, 10)}` });
    if (error) throw error;
    return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
  });
}

export async function verifyCode(_: FormState, f: FormData): Promise<FormState> {
  if ((await currentAdmin()) !== "verify") redirect("/admin/sign-in");
  const r = await run(async () => {
    const { factorId, code } = z.object({ factorId: z.string().min(1), code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the app.") }).parse(Object.fromEntries(f));
    const { auth } = await authClient();
    const { data: { user } } = await auth.getUser();
    await limit("admin-code", user!.id, 10, 900);
    const { error } = await auth.mfa.challengeAndVerify({ factorId, code });
    if (error) throw new AppError("code", "That code didn't work. Check the time on your phone and try the newest code.");
    return "";
  });
  if (r.ok) redirect("/admin");
  return r;
}

export async function adminSignOut() {
  await signOutAdmin();
  redirect("/admin/sign-in");
}

/* ---------- Shops ---------- */

export const suspendShop = async (tenantId: string, reason: string) => act((m) => m.paused, (a) => admin.setSuspended(a, tenantId, true, String(reason)));
export const resumeShop = async (tenantId: string, reason: string) => act((m) => m.resumed, (a) => admin.setSuspended(a, tenantId, false, String(reason)));
export const setPlan = async (tenantId: string, _: FormState, f: FormData) =>
  act((m) => m.planUpdated, (a) => admin.setPlan(a, tenantId, { planId: text(f, "planId"), endsOn: text(f, "endsOn"), trial: f.get("trial") === "on", reason: text(f, "reason") }));
export const unlockStaff = async (tenantId: string, staffId: string) => act((m) => m.unlocked, (a) => admin.unlockStaff(a, tenantId, staffId));
export const disconnectDevice = async (tenantId: string, deviceId: string) => act((m) => m.disconnected, (a) => admin.disconnectDevice(a, tenantId, deviceId));
export const setOwnerDisabled = async (tenantId: string, userId: string, disabled: boolean, _: FormState, f: FormData) =>
  act((m) => (disabled ? m.disabled : m.enabled), (a) => admin.setOwnerDisabled(a, tenantId, userId, disabled, text(f, "reason")));

export type Lookup = Result<Awaited<ReturnType<typeof admin.lookupCustomer>>> | null;
export async function lookupCustomer(tenantId: string, _: Lookup, f: FormData): Promise<Lookup> {
  const a = await requireAdmin();
  return run(() => admin.lookupCustomer(a, tenantId, text(f, "phone"), text(f, "reason")));
}

/* ---------- Payments and settings ---------- */

export const approve = async (paymentId: string) => act((m) => m.approved, (a) => approvePayment(a.userId, z.uuid().parse(paymentId)));
export const reject = async (paymentId: string, _: FormState, f: FormData) => act((m) => m.rejected, (a) => rejectPayment(a.userId, z.uuid().parse(paymentId), text(f, "note")));
export const saveSettings = async (_: FormState, f: FormData) => act((m) => m.settingsSaved, (a) => admin.saveSettings(a, Object.fromEntries(f)));

/* ---------- Features and plans ---------- */

const planForm = (f: FormData) => ({ ...Object.fromEntries(f), features: f.getAll("features") });
/** What a change would do to shops, in words, to read before saving. Empty when no shop is affected. */
async function preview(work: () => Promise<offer.Impact>): Promise<Result<string[]>> {
  await requireAdmin();
  const [t, lang] = await Promise.all([getT(), getLang()]);
  const g = t.features.admin;
  return run(async () => {
    const [i, { features }] = [await work(), await offer.catalogue()];
    const name = (key: FeatureKey) => featureText(t, lang, key, features.find((f) => f.key === key)?.copy).name;
    return [
      ...i.lose.map((x) => g.lose(x.n, name(x.key))), ...i.gain.map((x) => g.gain(x.n, name(x.key))),
      ...(i.overCustomers ? [g.overCustomers(i.overCustomers)] : []), ...(i.stampsMayPause ? [g.stampsMayPause] : []), ...(i.overStaff ? [g.overStaff(i.overStaff)] : []),
    ];
  });
}
async function change(message: (m: Dict["features"]["admin"]["msg"]) => string, work: (a: Admin) => Promise<unknown>): Promise<Result<string>> {
  const text = message((await getT()).features.admin.msg);
  return act(() => text, work);
}
export const previewFeature = async (key: string, f: FormData) => preview(() => offer.featureImpact(key, Object.fromEntries(f)));
export const saveFeature = async (key: string, f: FormData) => change((m) => m.feature, (a) => offer.saveFeature(a, key, Object.fromEntries(f)));
export const previewPlan = async (planId: string | null, f: FormData) => preview(() => offer.planImpact(planId, planForm(f)));
export const savePlan = async (planId: string | null, f: FormData) => change((m) => (planId ? m.plan : m.created), (a) => offer.savePlan(a, planId, planForm(f)));
export const setPlanActive = async (planId: string, active: boolean) => change((m) => (active ? m.restored : m.retired), (a) => offer.setPlanActive(a, planId, active === true));
export const setOverride = async (tenantId: string, key: string, _: FormState, f: FormData) => change((m) => m.override, (a) => offer.setOverride(a, tenantId, key, Object.fromEntries(f)));

/** The header search. Shops only; customer data never comes up here. */
export async function findShop(q: string) {
  const a = await requireAdmin();
  return run(async () => {
    await limit("admin-search", a.userId, 600, 600);
    return (await admin.searchShops(String(q))).map((r) => ({ id: r.id, title: r.name, sub: `/s/${r.slug}`, href: `/admin/shops/${r.id}` }));
  });
}
