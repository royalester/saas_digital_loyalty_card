"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { run, type Result } from "@/lib/action";
import { requireOwner, signOutOwner } from "@/lib/owner-session";
import { AppError } from "@/lib/errors";
import { limit } from "@/lib/rate-limit";
import * as billing from "@/modules/billing/service";
import * as media from "@/modules/media/service";
import * as owners from "@/modules/owners/service";
import { addStaff, createPairing, revokeDevice } from "@/modules/staff/service";

export type FormState = Result<string> | null;
const id = z.uuid();

async function save(message: string, work: (o: owners.Owner) => Promise<unknown>): Promise<Result<string>> {
  const owner = await requireOwner();
  const r = await run(async () => { await work(owner); return message; });
  if (r.ok) revalidatePath("/dashboard", "layout");
  return r;
}
export const saveProgram = async (_: FormState, f: FormData) => save("Saved. New visits use these settings.", async (o) => owners.updateProgram(o, owners.parseProgramForm(Object.fromEntries(f))));
export const addReward = async (_: FormState, f: FormData) => save("Reward added.", (o) => owners.addReward(o, Object.fromEntries(f)));
export const retireReward = async (rewardId: string) => save("Reward removed.", (o) => owners.retireReward(o, id.parse(rewardId)));
export const addTier = async (_: FormState, f: FormData) => save("Level added.", async (o) => owners.addTier(o, Object.fromEntries(f)));
export const removeTier = async (tierId: string) => save("Level removed.", (o) => owners.removeTier(o, id.parse(tierId)));
export const saveDesign = async (_: FormState, f: FormData) => save("Saved. Customers see it the next time they open their card.", (o) => owners.updateDesign(o, Object.fromEntries(f)));
export const addPerson = async (_: FormState, f: FormData) => save("Added.", async (o) => {
  const name = z.string().trim().min(2, "Enter a name.").max(40).parse(f.get("name"));
  await addStaff(o.tenantId, { name, pin: String(f.get("pin") ?? ""), role: f.get("manager") ? "manager" : "staff" });
});
export const removePerson = async (staffId: string) => save("Removed.", (o) => owners.removeStaff(o, id.parse(staffId)));
export const newPin = async (staffId: string, pin: string) => save("PIN changed.", (o) => owners.resetPin(o, id.parse(staffId), pin));
export const disconnect = async (deviceId: string) => save("Phone disconnected.", (o) => revokeDevice(o.tenantId, id.parse(deviceId)));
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
export const removeImage = async (kind: string) => save("Removed.", (o) => media.removeShopImage(o, imageKind.parse(kind)));

export async function sendPayment(_: FormState, f: FormData): Promise<FormState> {
  return save("Thanks! We'll check your payment, usually within a day. Your plan updates here once it's approved.", async (o) => {
    await limit("payment", o.tenantId, 10, 3600);
    const proof = f.get("proof");
    await billing.submitPayment(o, Object.fromEntries(f), proof instanceof File ? new Uint8Array(await proof.arrayBuffer()) : new Uint8Array());
  });
}
