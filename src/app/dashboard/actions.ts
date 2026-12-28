"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { withTenant } from "@/db/with-tenant";
import type { Dict } from "@/i18n";
import { getT } from "@/i18n/server";
import { run, type Result } from "@/lib/action";
import { localPhone } from "@/lib/phone";
import { removeCustomer as eraseCustomer, setCustomerOffers } from "@/modules/customers/service";
import { reverseByOwner } from "@/modules/loyalty/service";
import { decideReview } from "@/modules/reviews/service";
import { findCustomers } from "@/modules/reports/queries";
import { requireOwner, signOutOwner } from "@/lib/owner-session";
import { AppError } from "@/lib/errors";
import { limit } from "@/lib/rate-limit";
import * as billing from "@/modules/billing/service";
import * as media from "@/modules/media/service";
import * as owners from "@/modules/owners/service";
import { FEATURES } from "@/config/features";
import { saveInterest } from "@/modules/features/service";
import { parseInfo, saveInfo } from "@/modules/tenants/info";
import { addStaff, createPairing, revokeDevice } from "@/modules/staff/service";

export type FormState = Result<string> | null;
type Msg = (m: Dict["owner"]["msg"]) => string;
const id = z.uuid();

async function save(message: Msg, work: (o: owners.Owner) => Promise<unknown>): Promise<Result<string>> {
  const owner = await requireOwner();
  const text = message((await getT()).owner.msg);
  const r = await run(async () => { await work(owner); return text; });
  if (r.ok) revalidatePath("/dashboard", "layout");
  return r;
}
export const saveProgram = async (_: FormState, f: FormData) => save((m) => m.programSaved, async (o) => owners.updateProgram(o, owners.parseProgramForm(Object.fromEntries(f))));
export const addReward = async (_: FormState, f: FormData) => save((m) => m.rewardAdded, (o) => owners.addReward(o, Object.fromEntries(f)));
export const retireReward = async (rewardId: string) => save((m) => m.rewardRemoved, (o) => owners.retireReward(o, id.parse(rewardId)));
export const editReward = async (rewardId: string, _: FormState, f: FormData) => save((m) => m.rewardSaved, (o) => owners.updateReward(o, id.parse(rewardId), Object.fromEntries(f)));
export const addTier = async (_: FormState, f: FormData) => save((m) => m.levelAdded, async (o) => owners.addTier(o, Object.fromEntries(f)));
export const removeTier = async (tierId: string) => save((m) => m.levelRemoved, (o) => owners.removeTier(o, id.parse(tierId)));
export const saveDesign = async (_: FormState, f: FormData) => save((m) => m.designSaved, (o) => owners.updateDesign(o, Object.fromEntries(f)));
export const addPerson = async (_: FormState, f: FormData) => save((m) => m.personAdded, async (o) => {
  const name = z.string().trim().min(2, "Enter a name.").max(40).parse(f.get("name"));
  await addStaff(o.tenantId, { name, pin: String(f.get("pin") ?? ""), role: f.get("manager") ? "manager" : "staff" });
});
export const removePerson = async (staffId: string) => save((m) => m.personRemoved, (o) => owners.removeStaff(o, id.parse(staffId)));
export const newPin = async (staffId: string, pin: string) => save((m) => m.pinChanged, (o) => owners.resetPin(o, id.parse(staffId), pin));
export const disconnect = async (deviceId: string) => save((m) => m.phoneDisconnected, (o) => revokeDevice(o.tenantId, id.parse(deviceId)));
export async function pairingLink(branchId: string, name: string): Promise<Result<string>> {
  const o = await requireOwner();
  return run(async () => {
    const phone = z.string().trim().min(2, "Name the phone, such as Counter phone.").max(40).parse(name);
    return `/staff/pair?code=${await createPairing(o.tenantId, id.parse(branchId), phone)}`;
  });
}
export async function signOut() {
  await signOutOwner();
  redirect("/dashboard/sign-in");
}

const imageKind = z.enum(["logo", "photo"]);
/** Returns the picture's new address so the preview can show it straight away. */
export async function uploadImage(kind: string, f: FormData): Promise<Result<string>> {
  const o = await requireOwner();
  const r = await run(async () => {
    const file = f.get("file");
    if (!(file instanceof File) || !file.size) throw new AppError("input", "Choose a picture first.");
    await limit("image", o.tenantId, 30, 3600);
    return media.setShopImage(o, imageKind.parse(kind), new Uint8Array(await file.arrayBuffer()));
  });
  if (r.ok) revalidatePath("/dashboard", "layout");
  return r;
}
export const removeImage = async (kind: string) => save((m) => m.imageRemoved, (o) => media.removeShopImage(o, imageKind.parse(kind)));

export async function sendPayment(_: FormState, f: FormData): Promise<FormState> {
  return save((m) => m.paymentSent, async (o) => {
    await limit("payment", o.tenantId, 10, 3600);
    const proof = f.get("proof");
    await billing.submitPayment(o, { ...Object.fromEntries(f), addons: f.getAll("addons") }, proof instanceof File ? new Uint8Array(await proof.arrayBuffer()) : new Uint8Array());
  });
}

export async function interested(key: string): Promise<Result<string>> {
  const o = await requireOwner();
  const t = await getT();
  const r = await run(async () => { await saveInterest(o, z.enum(FEATURES).parse(key)); return t.features.owner.thanks; });
  if (r.ok) revalidatePath("/dashboard", "layout");
  return r;
}

/** The search at the top of every owner page. Owners see full numbers: they are the shop's own records. */
export async function findCustomer(q: string) {
  const o = await requireOwner();
  return run(async () => {
    await limit("owner-search", o.userId, 600, 600);
    const rows = await withTenant(o.tenantId, (tx) => findCustomers(tx, o.tenantId, String(q).slice(0, 60), false));
    return rows.map((r) => ({ id: r.id, title: r.name, sub: localPhone(r.phone), right: String(r.units), href: `/dashboard/customers/${r.id}` }));
  });
}

/** An owner correcting a mistake, with a reason, like a manager at the counter. */
export const undoEntry = async (membershipId: string, entryId: string, reason: string) => save((m) => m.undone, (o) =>
  reverseByOwner(o, { membershipId: id.parse(membershipId), entryId: id.parse(entryId), reason: String(reason).slice(0, 200), idempotencyKey: crypto.randomUUID() }));

/** A customer's privacy request, handled by the owner. Both are saved in the shop's activity log. */
export const removeCustomer = async (membershipId: string, reason: string) => save((m) => m.customerRemoved, (o) => eraseCustomer(o, id.parse(membershipId), String(reason).slice(0, 200)));
export const customerOffers = async (membershipId: string, on: boolean) => save((m) => (on ? m.offersOn : m.offersOff), (o) => setCustomerOffers(o, id.parse(membershipId), on === true));
export const reviewDecision = async (reviewId: string, show: boolean) => save((m) => (show ? m.reviewShown : m.reviewHidden), (o) => decideReview(o, id.parse(reviewId), show === true));

export const saveDetails = async (_: FormState, f: FormData) => save((m) => m.detailsSaved, async (o) => saveInfo(o, parseInfo(f)));
export const saveReminder = async (_: FormState, f: FormData) => save((m) => m.reminderSaved, (o) => owners.saveReminder(o, Object.fromEntries(f)));
/** The page isn't refreshed, so the list doesn't jump while the owner works down it. */
export async function reminded(membershipId: string): Promise<Result<null>> {
  const o = await requireOwner();
  return run(async () => { await owners.markReminded(o, id.parse(membershipId)); return null; });
}
