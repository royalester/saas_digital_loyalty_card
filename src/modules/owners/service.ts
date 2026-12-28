import { and, eq, isNull, ne } from "drizzle-orm";
import { REMINDER_DAYS, REMINDER_TEXT, type Reminder } from "@/config/reminders";
import { z } from "zod";
import { systemDb } from "@/db/client";
import { balances, branches, rewards, staff, staffDevices, tenants, tenantUsers, tiers } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { toCentavos, toMilli } from "@/lib/numbers";
import { hashPin } from "@/lib/tokens";
import { audit } from "@/modules/audit/service";
import { programConfig, type ProgramConfig } from "@/modules/programs/schema";
import { getActiveProgram } from "@/modules/programs/queries";
import { saveProgram } from "@/modules/programs/service";
import { assertFeature, getEntitlements, hasFeature } from "@/modules/billing/entitlements";
import { baseTheme, themes } from "@/themes/ids";

export type Owner = { userId: string; tenantId: string };
const by = (o: Owner) => `owner:${o.userId}`;
const count = (min: number, max: number, label: string) => z.coerce.number(`${label} must be a number.`).int(`${label} must be a whole number.`).min(min, `${label} must be at least ${min}.`).max(max, `${label} can be at most ${max}.`);

/** Every shop this person may manage. Checked on each request, so removing someone works at once. */
export async function shopsOf(userId: string) {
  const db = await systemDb();
  return db.select({ id: tenants.id, name: tenants.name, slug: tenants.slug, suspendedAt: tenants.suspendedAt, suspendReason: tenants.suspendReason }).from(tenantUsers).innerJoin(tenants, eq(tenants.id, tenantUsers.tenantId)).where(eq(tenantUsers.userId, userId)).orderBy(tenants.name);
}

const programForm = z.object({
  type: z.enum(["visit_stamp", "quantity_stamp", "spend_points"]),
  stampsPerVisit: z.string().default("1"), unitLabel: z.string().default(""), perStamp: z.string().default(""), maxQuantity: z.string().default(""),
  pesoPerPoint: z.string().default(""), maxPeso: z.string().default(""), minMinutesBetween: z.string().default("0"), expiryDays: z.string().default(""), along: z.string().default(""),
});
export function parseProgramForm(raw: Record<string, unknown>): ProgramConfig {
  const f = programForm.parse(raw);
  const shared = { minMinutesBetween: count(0, 10_080, "Minutes between visits").parse(f.minMinutesBetween || "0"), expiryDays: f.expiryDays.trim() ? count(1, 3650, "Expiry days").parse(f.expiryDays) : null, along: f.along === "on" };
  if (f.type === "visit_stamp") return programConfig.parse({ type: f.type, stampsPerVisit: count(1, 20, "Stamps per visit").parse(f.stampsPerVisit), ...shared });
  const [per, max] = f.type === "quantity_stamp" ? [toMilli(f.perStamp), toMilli(f.maxQuantity)] : [toCentavos(f.pesoPerPoint), toCentavos(f.maxPeso)];
  if (per < 1) throw new AppError("input", "The amount needed must be more than zero.");
  if (max < per) throw new AppError("input", "The approval limit must be at least the amount needed for one.");
  if (f.type === "spend_points") return programConfig.parse({ type: f.type, centavosPerPoint: per, maxCentavos: max, ...shared });
  if (!f.unitLabel.trim()) throw new AppError("input", "Enter what you count, such as kg or cup.");
  return programConfig.parse({ type: f.type, unitLabel: f.unitLabel, milliPerStamp: per, maxMilli: max, ...shared });
}
export const updateProgram = (o: Owner, config: ProgramConfig) => withTenant(o.tenantId, async (tx) => {
  // Without the feature the form leaves this choice out, so the saved one stays for when it's back.
  const along = (await hasFeature(tx, o.tenantId, "along")) ? config.along : (await getActiveProgram(tx, o.tenantId)).config.along;
  const saved = await saveProgram(tx, o.tenantId, { ...config, along });
  await audit(tx, o.tenantId, by(o), "program.saved", { type: config.type, along, version: saved.version });
});

export const rewardInput = z.object({ name: z.string().trim().min(2, "Enter the reward's name.").max(40), details: z.string().trim().max(80).default(""), cost: count(1, 100_000, "Cost") });
export const addReward = (o: Owner, raw: unknown) => withTenant(o.tenantId, async (tx) => {
  await tx.insert(rewards).values({ ...rewardInput.parse(raw), tenantId: o.tenantId });
});
/** Changed in place, so a customer who already claimed it on this round isn't offered it again. */
export const updateReward = (o: Owner, id: string, raw: unknown) => withTenant(o.tenantId, async (tx) => {
  const next = rewardInput.parse(raw);
  const mine = and(eq(rewards.tenantId, o.tenantId), eq(rewards.id, id), eq(rewards.active, true));
  const [old] = await tx.select({ name: rewards.name, details: rewards.details, cost: rewards.cost }).from(rewards).where(mine);
  if (!old) throw new AppError("reward_missing", "This reward is no longer available.");
  await tx.update(rewards).set(next).where(mine);
  await audit(tx, o.tenantId, by(o), "reward.changed", { rewardId: id, from: old, to: next });
});
/** Rewards are retired, not deleted, because past redemptions point to them. */
export const retireReward = (o: Owner, id: string) => withTenant(o.tenantId, async (tx) => {
  const others = await tx.$count(rewards, and(eq(rewards.tenantId, o.tenantId), eq(rewards.active, true), ne(rewards.id, id)));
  if (!others) throw new AppError("last_reward", "Keep at least one reward. Add the new one first, then remove this.");
  await tx.update(rewards).set({ active: false }).where(and(eq(rewards.tenantId, o.tenantId), eq(rewards.id, id)));
});

export const tierInput = z.object({ name: z.string().trim().min(2, "Enter the level's name.").max(20), minVisits: count(1, 1000, "Visits"), multiplier: z.string() });
export const addTier = (o: Owner, raw: unknown) => {
  const t = tierInput.parse(raw);
  const multiplierPercent = toCentavos(t.multiplier);
  if (multiplierPercent < 100 || multiplierPercent > 1000) throw new AppError("input", "The bonus must be between 1 and 10 times.");
  return withTenant(o.tenantId, async (tx) => {
    await assertFeature(tx, o.tenantId, "levels");
    await tx.insert(tiers).values({ tenantId: o.tenantId, name: t.name, minVisits: t.minVisits, multiplierPercent, perks: `Earn ${multiplierPercent / 100}x` });
  });
};
export const removeTier = (o: Owner, id: string) => withTenant(o.tenantId, async (tx) => {
  await tx.delete(tiers).where(and(eq(tiers.tenantId, o.tenantId), eq(tiers.id, id)));
});

export const designInput = z.object({ name: z.string().trim().min(2).max(40), themeId: z.enum(themes), accent: z.string().regex(/^#[0-9a-f]{6}$/i, "Choose a colour.").optional() });
export const updateDesign = (o: Owner, raw: unknown) => withTenant(o.tenantId, async (tx) => {
  const d = designInput.parse(raw);
  const [shop] = await tx.select({ old: tenants.themeOptions, themeId: tenants.themeId, shopType: tenants.shopType }).from(tenants).where(eq(tenants.id, o.tenantId));
  // On a plan without designs, the shop's earlier choice stays saved for when it upgrades.
  const free = await hasFeature(tx, o.tenantId, "designs");
  if (!free && d.themeId !== baseTheme(shop!.shopType)) await assertFeature(tx, o.tenantId, "designs");
  await tx.update(tenants).set({ name: d.name, themeId: free ? d.themeId : shop!.themeId, themeOptions: { ...shop!.old, accent: d.accent } }).where(eq(tenants.id, o.tenantId));
});

export const team = (o: Owner) => withTenant(o.tenantId, async (tx) => ({
  maxStaff: (await getEntitlements(tx, o.tenantId)).maxStaff,
  people: await tx.select({ id: staff.id, name: staff.name, role: staff.role, lockedUntil: staff.lockedUntil }).from(staff).where(and(eq(staff.tenantId, o.tenantId), eq(staff.active, true))).orderBy(staff.name),
  devices: (await tx.select().from(staffDevices).where(and(eq(staffDevices.tenantId, o.tenantId), isNull(staffDevices.revokedAt))).orderBy(staffDevices.name)).filter((d) => d.pairedAt),
  branches: await tx.select({ id: branches.id, name: branches.name }).from(branches).where(eq(branches.tenantId, o.tenantId)).orderBy(branches.createdAt),
}));
export const removeStaff = (o: Owner, id: string) => withTenant(o.tenantId, async (tx) => {
  await tx.update(staff).set({ active: false }).where(and(eq(staff.tenantId, o.tenantId), eq(staff.id, id)));
  await audit(tx, o.tenantId, by(o), "staff.removed", { staffId: id });
});
/** Also unlocks someone who typed the wrong PIN too often. */
export async function resetPin(o: Owner, id: string, pin: string) {
  const pinHash = await hashPin(pin);
  await withTenant(o.tenantId, async (tx) => {
    await tx.update(staff).set({ pinHash, failedAttempts: 0, lockedUntil: null }).where(and(eq(staff.tenantId, o.tenantId), eq(staff.id, id)));
    await audit(tx, o.tenantId, by(o), "staff.pin_reset", { staffId: id });
  });
}

const reminderInput = z.object({ on: z.string().optional(), days: count(REMINDER_DAYS.min, REMINDER_DAYS.max, "Days"), text: z.string().trim().max(300, "Keep the message under 300 characters.").default("") });
export const saveReminder = (o: Owner, raw: unknown) => withTenant(o.tenantId, async (tx) => {
  const f = reminderInput.parse(raw);
  await assertFeature(tx, o.tenantId, "reminders");
  // The usual message isn't saved, so a shop that never changed it gets later improvements.
  const reminder: Partial<Reminder> = { on: f.on === "on", days: f.days, ...(f.text && f.text !== REMINDER_TEXT && { text: f.text }) };
  await tx.update(tenants).set({ reminder }).where(eq(tenants.id, o.tenantId));
});
/** Takes the customer off the list until they visit and go quiet again. */
export const markReminded = (o: Owner, membershipId: string) => withTenant(o.tenantId, async (tx) => {
  await assertFeature(tx, o.tenantId, "reminders");
  await tx.update(balances).set({ remindedAt: new Date() }).where(and(eq(balances.tenantId, o.tenantId), eq(balances.membershipId, membershipId)));
});
