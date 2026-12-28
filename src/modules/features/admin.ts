import "server-only";
import { and, count, countDistinct, eq, gte, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { decideAccess, FEATURES, FIXED_PLANS, isOn, type FeatureCopy, type FeatureKey } from "@/config/features";
import { systemDb, type Tx } from "@/db/client";
import { auditLogs, balances, featureInterest, features, memberships, planFeatures, plans, programs, programVersions, reviews, staff, subscriptionAddons, subscriptions, tenantFeatures, tenants, tiers } from "@/db/schema";
import { AppError } from "@/lib/errors";
import type { Admin } from "@/lib/admin-session";
import { toCentavos } from "@/lib/numbers";
import { addonLive, overrideLive, planInForce } from "@/modules/billing/entitlements";
import { adminLogEntry as log } from "@/modules/billing/service";
import { liveMember } from "@/modules/customers/live";
import { slugify } from "@/modules/tenants/service";
import { hasInfo } from "@/config/shop-info";
import { baseTheme } from "@/themes/ids";

type Conn = Awaited<ReturnType<typeof systemDb>> | Tx;
const DAY = 86_400_000;
const featureKey = z.enum(FEATURES);
const reason = z.string().trim().min(3, "Enter a reason, at least 3 letters.").max(200);
const pesos = (s: string, label: string) => {
  const c = toCentavos(s || "0");
  if (c > 100_000_00) throw new AppError("input", `${label} is too high.`);
  return c;
};

/* ---------- Reading ---------- */

/** Everything needed to decide access for every shop at once, so a change can be tried out before it's saved. */
async function snapshot(db: Conn, now: Date) {
  const shops = await db.select({ id: tenants.id, planId: subscriptions.planId, endsAt: subscriptions.endsAt, isTrial: subscriptions.isTrial })
    .from(tenants).leftJoin(subscriptions, eq(subscriptions.tenantId, tenants.id));
  const addons = await db.select().from(subscriptionAddons), overrides = await db.select().from(tenantFeatures);
  const at = <T extends { tenantId: string; featureKey: string }>(rows: T[]) => new Map(rows.map((r) => [`${r.tenantId} ${r.featureKey}`, r]));
  const addonAt = at(addons), overrideAt = at(overrides);
  return shops.map((s) => {
    const planId = planInForce(s.planId === null ? null : { planId: s.planId, endsAt: s.endsAt, isTrial: !!s.isTrial }, now);
    return {
      id: s.id, planId,
      facts: (key: FeatureKey) => ({ addon: addonLive(planId, addonAt.get(`${s.id} ${key}`), now), override: overrideLive(overrideAt.get(`${s.id} ${key}`), now) }),
    };
  });
}
type Rules = { enabled: Set<string>; inPlan: Set<string> };
async function currentRules(db: Conn): Promise<Rules> {
  return {
    enabled: new Set((await db.select().from(features)).filter((f) => f.enabled).map((f) => f.key)),
    inPlan: new Set((await db.select().from(planFeatures)).map((r) => `${r.planId} ${r.featureKey}`)),
  };
}
type Shops = Awaited<ReturnType<typeof snapshot>>;
const accessIn = (s: Shops[number], key: FeatureKey, r: Rules) => decideAccess({ enabled: r.enabled.has(key), inPlan: r.inPlan.has(`${s.planId} ${key}`), ...s.facts(key) });

/** Shops really using each feature, not just allowed to. */
async function usage(db: Conn, now: Date): Promise<Record<FeatureKey, Set<string>>> {
  const month = new Date(now.getTime() - 30 * DAY);
  const ids = (rows: { id: string }[]) => new Set(rows.map((r) => r.id));
  const looks = await db.select({ id: tenants.id, shopType: tenants.shopType, themeId: tenants.themeId, options: tenants.themeOptions, info: tenants.info }).from(tenants);
  // The highest version of each shop's program is the one in force.
  const rules = new Map((await db.select({ id: programs.tenantId, config: programVersions.config }).from(programs).innerJoin(programVersions, eq(programVersions.programId, programs.id))
    .where(eq(programs.active, true)).orderBy(programVersions.version)).map((r) => [r.id, r.config as { along?: boolean }]));
  return {
    designs: ids(looks.filter((s) => s.themeId !== baseTheme(s.shopType) || s.options.photoUrl)),
    reviews: ids(await db.selectDistinct({ id: reviews.tenantId }).from(reviews).where(gte(reviews.updatedAt, month))),
    levels: ids(await db.selectDistinct({ id: tiers.tenantId }).from(tiers)),
    export: ids(await db.selectDistinct({ id: auditLogs.tenantId }).from(auditLogs).where(and(eq(auditLogs.action, "customers.exported"), gte(auditLogs.createdAt, month)))),
    along: new Set([...rules].filter(([, c]) => c.along).map(([id]) => id)),
    reminders: ids(await db.selectDistinct({ id: balances.tenantId }).from(balances).where(gte(balances.remindedAt, month))),
    details: ids(looks.filter((s) => hasInfo(s.info))),
  };
}

/** The Features and Plans tabs in Settings. */
export async function catalogue(now = new Date()) {
  const db = await systemDb();
  const [shops, rules, used] = [await snapshot(db, now), await currentRules(db), await usage(db, now)];
  const rows = await db.select().from(features);
  const asked = await db.select({ key: featureInterest.featureKey, n: countDistinct(featureInterest.tenantId) }).from(featureInterest).groupBy(featureInterest.featureKey);
  return {
    features: FEATURES.flatMap((key) => {
      const f = rows.find((x) => x.key === key);
      if (!f) return [];
      const access = shops.map((s) => ({ id: s.id, a: accessIn(s, key, rules) }));
      return [{
        ...f, on: access.filter((x) => isOn(x.a)).length, using: access.filter((x) => isOn(x.a) && used[key].has(x.id)).length,
        buying: access.filter((x) => x.a === "addon").length, interested: asked.find((x) => x.key === key)?.n ?? 0,
      }];
    }),
    plans: (await db.select().from(plans).orderBy(plans.sort, plans.priceCentavos)).map((p) => ({
      ...p, features: FEATURES.filter((k) => rules.inPlan.has(`${p.id} ${k}`)), shops: shops.filter((s) => s.planId === p.id).length, fixed: FIXED_PLANS.includes(p.id),
    })),
    shops: shops.length,
  };
}
export type Catalogue = Awaited<ReturnType<typeof catalogue>>;

/** One shop's features for its admin page: what it has now and any override, with the reason. */
export async function shopFeatures(tenantId: string, now = new Date()) {
  const db = await systemDb();
  const shop = (await snapshot(db, now)).find((s) => s.id === tenantId);
  if (!shop) return [];
  const rules = await currentRules(db);
  const [rows, overrides] = [await db.select().from(features), await db.select().from(tenantFeatures).where(eq(tenantFeatures.tenantId, tenantId))];
  return FEATURES.flatMap((key) => {
    const f = rows.find((x) => x.key === key);
    if (!f) return [];
    const o = overrides.find((x) => x.featureKey === key);
    return [{ key, copy: f.copy, access: accessIn(shop, key, rules), override: o && overrideLive(o, now) !== null ? { allowed: o.allowed, endsAt: o.endsAt, reason: o.reason } : null }];
  });
}

/* ---------- Trying a change out ---------- */

export type Impact = { lose: { key: FeatureKey; n: number }[]; gain: { key: FeatureKey; n: number }[]; overCustomers: number; overStaff: number; stampsMayPause: boolean };
function compare(shops: Shops, before: Rules, after: Rules) {
  const by = (from: Rules, to: Rules) => FEATURES.map((key) => ({ key, n: shops.filter((s) => isOn(accessIn(s, key, from)) && !isOn(accessIn(s, key, to))).length })).filter((x) => x.n);
  return { lose: by(before, after), gain: by(after, before) };
}
/** Shops on this plan that a lower limit would newly leave over it. */
async function newlyOver(db: Conn, on: string[], table: "customers" | "staff", from: number | null, to: number | null) {
  if (to === null || !on.length || (from !== null && to >= from)) return 0;
  const rows = table === "customers"
    ? await db.select({ n: count() }).from(memberships).where(and(inArray(memberships.tenantId, on), liveMember())).groupBy(memberships.tenantId)
    : await db.select({ n: count() }).from(staff).where(and(inArray(staff.tenantId, on), eq(staff.active, true))).groupBy(staff.tenantId);
  return rows.filter((r) => r.n > to && (from === null || r.n <= from)).length;
}

/* ---------- Features ---------- */

const words = (max: number) => z.string().trim().max(max).default("");
const featureInput = z.object({ enabled: z.boolean(), sellable: z.boolean(), price: z.string().trim().max(12).default(""), nameEn: words(40), textEn: words(160), nameFil: words(40), textFil: words(160) });
function parseFeature(raw: Record<string, unknown>) {
  const f = featureInput.parse({ ...raw, enabled: raw.enabled === "on", sellable: raw.sellable === "on" });
  const priceCentavos = pesos(f.price, "The price");
  if (f.sellable && priceCentavos < 100) throw new AppError("input", "Set an add-on price of at least ₱1.");
  const part = (name: string, text: string) => (name || text ? { ...(name && { name }), ...(text && { text }) } : undefined);
  const copy: FeatureCopy = {};
  const [en, fil] = [part(f.nameEn, f.textEn), part(f.nameFil, f.textFil)];
  if (en) copy.en = en;
  if (fil) copy.fil = fil;
  return { enabled: f.enabled, sellable: f.sellable, priceCentavos, copy };
}

export async function featureImpact(rawKey: string, raw: Record<string, unknown>, now = new Date()): Promise<Impact> {
  const key = featureKey.parse(rawKey), next = parseFeature(raw), db = await systemDb();
  const rules = await currentRules(db), enabled = new Set(rules.enabled);
  if (next.enabled) enabled.add(key); else enabled.delete(key);
  return { ...compare(await snapshot(db, now), rules, { ...rules, enabled }), overCustomers: 0, overStaff: 0, stampsMayPause: false };
}
export async function saveFeature(a: Admin, rawKey: string, raw: Record<string, unknown>) {
  const key = featureKey.parse(rawKey), next = parseFeature(raw), db = await systemDb();
  await db.transaction(async (tx) => {
    const [old] = await tx.select().from(features).where(eq(features.key, key)).for("update");
    if (!old) throw new AppError("not_found", "That feature isn't set up yet.");
    await tx.update(features).set(next).where(eq(features.key, key));
    const pick = (f: typeof next) => ({ enabled: f.enabled, sellable: f.sellable, priceCentavos: f.priceCentavos });
    await log(tx, a.userId, "feature.changed", null, { feature: key, from: pick(old), to: pick(next) });
  });
}

/* ---------- Plans ---------- */

const limit = (label: string) => z.string().trim().default("").transform((s) => (s === "" ? null : Number(s)))
  .refine((n) => n === null || (Number.isInteger(n) && n >= 1 && n <= 1_000_000), `${label} must be a whole number, or empty for no limit.`);
const planInput = z.object({ name: z.string().trim().min(2, "Enter the plan's name.").max(20), price: z.string().trim().max(12).default(""), maxMembers: limit("Customers"), maxStaff: limit("Staff"), features: z.array(featureKey).default([]) });
function parsePlan(planId: string | null, raw: Record<string, unknown>) {
  const p = planInput.parse(raw);
  const priceCentavos = planId === "free" ? 0 : pesos(p.price, "The price");
  if (planId !== "free" && priceCentavos < 100) throw new AppError("input", "Set a price of at least ₱1. Only the Free plan costs nothing.");
  return { name: p.name, priceCentavos, maxMembers: p.maxMembers, maxStaff: p.maxStaff, features: [...new Set(p.features)] };
}
async function findPlan(db: Conn, planId: string) {
  const [plan] = await db.select().from(plans).where(eq(plans.id, planId));
  if (!plan) throw new AppError("not_found", "That plan no longer exists.");
  return plan;
}

export async function planImpact(planId: string | null, raw: Record<string, unknown>, now = new Date()): Promise<Impact> {
  const next = parsePlan(planId, raw), db = await systemDb();
  if (!planId) return { lose: [], gain: [], overCustomers: 0, overStaff: 0, stampsMayPause: false };
  const old = await findPlan(db, planId), rules = await currentRules(db), shops = await snapshot(db, now);
  const inPlan = new Set([...rules.inPlan].filter((x) => !x.startsWith(`${planId} `)).concat(next.features.map((k) => `${planId} ${k}`)));
  const on = shops.filter((s) => s.planId === planId).map((s) => s.id);
  const overCustomers = await newlyOver(db, on, "customers", old.maxMembers, next.maxMembers);
  // Only the Free limit decides when stamps pause: see stampingStatus.
  return { ...compare(shops, rules, { ...rules, inPlan }), overCustomers, overStaff: await newlyOver(db, on, "staff", old.maxStaff, next.maxStaff), stampsMayPause: planId === "free" && overCustomers > 0 };
}

export async function savePlan(a: Admin, planId: string | null, raw: Record<string, unknown>) {
  const { features: keys, ...next } = parsePlan(planId, raw), db = await systemDb();
  return db.transaction(async (tx) => {
    const [taken] = await tx.select({ id: plans.id }).from(plans).where(and(eq(plans.name, next.name), planId ? ne(plans.id, planId) : undefined));
    if (taken) throw new AppError("input", "Another plan already has that name.");
    let id = planId;
    const old = planId ? await findPlan(tx, planId) : null;
    if (old) {
      if (FIXED_PLANS.includes(old.id) && next.name !== old.name) throw new AppError("input", "Free and Pro keep their names, because the Terms mention them.");
      await tx.update(plans).set(next).where(eq(plans.id, old.id));
    } else {
      const all = await tx.select({ id: plans.id, sort: plans.sort }).from(plans);
      const base = slugify(next.name);
      id = all.some((p) => p.id === base) ? `${base}-${crypto.randomUUID().slice(0, 4)}` : base;
      await tx.insert(plans).values({ id, ...next, maxBranches: 1, sort: Math.max(...all.map((p) => p.sort)) + 1 });
    }
    const before = (await tx.select().from(planFeatures).where(eq(planFeatures.planId, id!))).map((r) => r.featureKey);
    await tx.delete(planFeatures).where(eq(planFeatures.planId, id!));
    if (keys.length) await tx.insert(planFeatures).values(keys.map((k) => ({ planId: id!, featureKey: k })));
    const pick = (p: typeof next) => ({ name: p.name, priceCentavos: p.priceCentavos, maxMembers: p.maxMembers, maxStaff: p.maxStaff });
    await log(tx, a.userId, old ? "plan.changed" : "plan.created", null, { plan: next.name, ...(old && { from: { ...pick(old), features: before } }), to: { ...pick(next), features: keys } });
    return id!;
  });
}

/** Retiring stops new sales. Shops on the plan keep it until it ends. */
export async function setPlanActive(a: Admin, planId: string, active: boolean) {
  const db = await systemDb();
  await db.transaction(async (tx) => {
    const plan = await findPlan(tx, planId);
    if (FIXED_PLANS.includes(plan.id)) throw new AppError("input", "Free and Pro can't be retired: new shops start on them.");
    await tx.update(plans).set({ active }).where(eq(plans.id, plan.id));
    await log(tx, a.userId, active ? "plan.restored" : "plan.retired", null, { plan: plan.name });
  });
}

/* ---------- One shop ---------- */

const overrideInput = z.object({ mode: z.enum(["plan", "on", "off"], "Choose an option."), endsOn: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Pick a date, or leave it empty for no end.").default(""), reason });
export async function setOverride(a: Admin, tenantId: string, rawKey: string, raw: Record<string, unknown>, now = new Date()) {
  const key = featureKey.parse(rawKey), input = overrideInput.parse(raw), db = await systemDb();
  // Lasts to the end of the chosen day in Manila.
  const endsAt = input.mode !== "plan" && input.endsOn ? new Date(`${input.endsOn}T23:59:59+08:00`) : null;
  if (endsAt && endsAt <= now) throw new AppError("input", "Pick a last day that hasn't passed.");
  await db.transaction(async (tx) => {
    const [shop] = await tx.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, z.uuid().parse(tenantId)));
    if (!shop) throw new AppError("not_found", "That shop no longer exists.");
    if (input.mode === "plan") {
      await tx.delete(tenantFeatures).where(and(eq(tenantFeatures.tenantId, tenantId), eq(tenantFeatures.featureKey, key)));
    } else {
      const values = { allowed: input.mode === "on", endsAt, reason: input.reason, createdAt: now };
      await tx.insert(tenantFeatures).values({ tenantId, featureKey: key, ...values }).onConflictDoUpdate({ target: [tenantFeatures.tenantId, tenantFeatures.featureKey], set: values });
    }
    await log(tx, a.userId, input.mode === "plan" ? "feature.override_removed" : "feature.override", tenantId, { feature: key, mode: input.mode, endsAt: endsAt?.toISOString() ?? null, reason: input.reason });
  });
}
