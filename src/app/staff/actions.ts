"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { withTenant } from "@/db/with-tenant";
import { run } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { toCentavos, toMilli } from "@/lib/numbers";
import { maskPhone } from "@/lib/phone";
import { limit } from "@/lib/rate-limit";
import { clearStaff, clientIp, currentDevice, currentStaff, saveDevice, saveStaff } from "@/lib/session";
import { readCard } from "@/lib/tokens";
import { issueRecovery } from "@/modules/customers/service";
import { getCard } from "@/modules/loyalty/queries";
import { earn, redeem, reverse } from "@/modules/loyalty/service";
import { findCustomers } from "@/modules/reports/queries";
import { pairDevice, requireStaff, verifyPin } from "@/modules/staff/service";
import { toCardView } from "@/themes/view";

const id = z.uuid();
async function me() {
  const actor = await currentStaff();
  if (!actor) throw new AppError("staff_signed_out", "Please sign in again.");
  return actor;
}

export async function pair(code: string) {
  const r = await run(async () => {
    await limit("pair", await clientIp(), 10, 600);
    await saveDevice((await pairDevice(code)).token);
  });
  if (r.ok) redirect("/staff");
  return r;
}
export async function signIn(staffId: string, pin: string) {
  const r = await run(async () => {
    const device = await currentDevice();
    if (!device) throw new AppError("no_device", "This phone is not connected to a shop.");
    await limit("pin", device.id, 40, 900);
    const s = await verifyPin(device.tenantId, id.parse(staffId), pin);
    await saveStaff({ tenantId: device.tenantId, deviceId: device.id, staffId: s.id });
  });
  if (r.ok) redirect("/staff");
  return r;
}
export async function signOut() {
  await clearStaff();
  redirect("/staff");
}

async function cardFor(membershipId: string) {
  const actor = await me();
  return withTenant(actor.tenantId, async (tx) => {
    await requireStaff(tx, actor);
    const card = await getCard(tx, membershipId);
    if (!card) throw new AppError("card_missing", "Card not found.");
    const undone = new Set(card.history.map((e) => e.reversesId));
    return { view: toCardView(card), phone: maskPhone(card.phone), config: card.config, undoable: card.history.filter((e) => (e.kind === "earn" || e.kind === "redeem") && !undone.has(e.id)).slice(0, 3).map((e) => e.id) };
  });
}
export type StaffCard = Awaited<ReturnType<typeof cardFor>>;

export const findByCode = async (token: string) => run(async () => cardFor(readCard(token, (await me()).tenantId)));
export const openCard = async (membershipId: string) => run(async () => cardFor(id.parse(membershipId)));
/** Name or last 4 digits. Results show only the last 4 digits of each number. */
export const searchCustomers = async (q: string) => run(async () => {
  const actor = await me();
  await limit("search", actor.deviceId, 300, 600);
  const rows = await withTenant(actor.tenantId, async (tx) => {
    await requireStaff(tx, actor);
    return findCustomers(tx, actor.tenantId, String(q).slice(0, 60), true);
  });
  return rows.map((r) => ({ id: r.id, title: r.name, sub: maskPhone(r.phone), right: String(r.units) }));
});

const earnInput = z.object({ membershipId: id, key: id, amount: z.string().max(12), manager: z.object({ staffId: id, pin: z.string() }).optional() });
export const giveUnits = async (raw: z.input<typeof earnInput>) => run(async () => {
  const input = earnInput.parse(raw);
  const actor = await me();
  const { config } = await cardFor(input.membershipId);
  const approvedById = input.manager && (await verifyPin(actor.tenantId, input.manager.staffId, input.manager.pin)).id;
  const r = await earn(actor, {
    membershipId: input.membershipId, idempotencyKey: input.key, approvedById,
    quantityMilli: config.type === "quantity_stamp" ? toMilli(input.amount) : undefined,
    amountCentavos: config.type === "spend_points" ? toCentavos(input.amount) : undefined,
  });
  return { units: r.entry.units, card: await cardFor(input.membershipId) };
});
export const claimReward = async (membershipId: string, rewardId: string, key: string) => run(async () => {
  await redeem(await me(), { membershipId: id.parse(membershipId), rewardId: id.parse(rewardId), idempotencyKey: id.parse(key) });
  return cardFor(membershipId);
});
export const undo = async (membershipId: string, entryId: string, reason: string, key: string) => run(async () => {
  await reverse(await me(), { membershipId: id.parse(membershipId), entryId: id.parse(entryId), reason: reason.slice(0, 200), idempotencyKey: id.parse(key) });
  return cardFor(membershipId);
});
export const moveCard = async (membershipId: string) => run(async () => {
  const actor = await me();
  const { view } = await cardFor(id.parse(membershipId));
  return `/s/${view.shop.slug}/recover?code=${await issueRecovery(actor, membershipId)}`;
});
