import { sql } from "drizzle-orm";
import {
  boolean, check, customType, foreignKey, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

import type { FeatureCopy, FeatureKey } from "../../config/features";
import type { Reminder } from "../../config/reminders";
import type { ShopInfo } from "../../config/shop-info";

const bytes = customType<{ data: Uint8Array; driverData: Uint8Array }>({ dataType: () => "bytea" });
const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();
const tenantId = () => uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" });

/* ---------- Platform ---------- */

/** Limits live in data so prices and quotas change without a deploy. null = unlimited. */
export const plans = pgTable("plans", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  priceCentavos: integer("price_centavos").notNull(),
  maxMembers: integer("max_members"),
  maxBranches: integer("max_branches").notNull(),
  maxStaff: integer("max_staff"),
  sort: integer("sort").notNull().default(0),
  /** A retired plan isn't sold any more. Shops already on it keep it until it ends. */
  active: boolean("active").notNull().default(true),
});

/** One row per key in config/features.ts. */
export const features = pgTable("features", {
  key: text("key").$type<FeatureKey>().primaryKey(),
  /** false = off for every shop, whatever they pay. */
  enabled: boolean("enabled").notNull().default(true),
  /** Can be bought on top of a paid plan that doesn't include it. */
  sellable: boolean("sellable").notNull().default(false),
  /** Add-on price per month. */
  priceCentavos: integer("price_centavos").notNull().default(0),
  copy: jsonb("copy").$type<FeatureCopy>().notNull().default({}),
});

export const planFeatures = pgTable("plan_features", {
  planId: text("plan_id").notNull().references(() => plans.id, { onDelete: "cascade" }),
  featureKey: text("feature_key").$type<FeatureKey>().notNull().references(() => features.key),
}, (t) => [primaryKey({ columns: [t.planId, t.featureKey] })]);

/** Konek+ staff who run the platform. They also need a second sign-in step (authenticator app). */
export const platformAdmins = pgTable("platform_admins", {
  userId: uuid("user_id").primaryKey(),
  email: text("email").notNull(),
  createdAt: createdAt(),
});

/** Settings an admin can change without a deploy, such as where shops send payments. */
export const platformSettings = pgTable("platform_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

/** Every admin action, with who did it and why. Kept apart from shop logs, since some actions involve no shop. */
export const adminLog = pgTable("admin_log", {
  id: id(),
  adminUserId: uuid("admin_user_id").notNull(),
  action: text("action").notNull(),
  tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "set null" }),
  detail: jsonb("detail").notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index().on(t.createdAt), index().on(t.tenantId, t.createdAt)]);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: at("window_start").notNull(),
  count: integer("count").notNull(),
});

/** A wallet is one customer's phone. It is not tied to an unverified mobile number. */
export const wallets = pgTable("wallets", { id: id(), createdAt: createdAt() });

export const walletSessions = pgTable("wallet_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  walletId: uuid("wallet_id").notNull().references(() => wallets.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
  expiresAt: at("expires_at").notNull(),
}, (t) => [index().on(t.walletId)]);

/* ---------- Shops ---------- */

export type ThemeOptions = { accent?: string; logoUrl?: string; photoUrl?: string };

export const tenants = pgTable("tenants", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  shopType: text("shop_type").notNull(),
  themeId: text("theme_id").notNull().default("karatula"),
  themeOptions: jsonb("theme_options").$type<ThemeOptions>().notNull().default({}),
  /** Price list, hours and contacts, all public. */
  info: jsonb("info").$type<ShopInfo>().notNull().default({}),
  /** When to remind quiet customers, and what to say. Empty = the usual settings. */
  reminder: jsonb("reminder").$type<Partial<Reminder>>().notNull().default({}),
  /** Set by Konek+ admins. Cards stay visible; staff actions and new sign-ups stop. */
  suspendedAt: at("suspended_at"),
  suspendReason: text("suspend_reason"),
  createdAt: createdAt(),
});

/** The shop's logo and photo, already shrunk and re-saved as WebP. Served publicly by id from /img/[id]. */
export const shopImages = pgTable("shop_images", {
  id: id(),
  tenantId: tenantId(),
  kind: text("kind", { enum: ["logo", "photo"] }).notNull(),
  data: bytes("data").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.tenantId, t.kind), check("kind", sql`${t.kind} in ('logo', 'photo')`)]);

/** What a payment is for, line by line, with the prices at the time. days is set when only part of a month is charged. */
export type PaymentItem = { kind: "plan" | "addon"; key: string; name: string; centavos: number; days?: number };

/** An owner's GCash or bank transfer, waiting for an admin to check it. Approving it extends the plan once. */
export const paymentSubmissions = pgTable("payment_submissions", {
  id: id(),
  tenantId: tenantId(),
  planId: text("plan_id").notNull().references(() => plans.id),
  /** "addons" adds features to the current plan until it ends, so months is 0. */
  kind: text("kind", { enum: ["plan", "addons"] }).notNull().default("plan"),
  months: integer("months").notNull(),
  /** Empty on payments sent before add-ons existed. */
  items: jsonb("items").$type<PaymentItem[]>().notNull().default([]),
  /** Set only when the owner's screen showed a different total, such as when a price changed while they were paying. */
  shownCentavos: integer("shown_centavos"),
  /** Worked out from the price list when submitted, never typed by the owner. */
  amountCentavos: integer("amount_centavos").notNull(),
  method: text("method", { enum: ["gcash", "bank"] }).notNull(),
  reference: text("reference").notNull(),
  /** The reference with spaces and dashes removed, used to catch the same receipt sent twice. */
  referenceKey: text("reference_key").notNull(),
  /** Screenshot of the receipt, re-saved as WebP. Only admins can open it. */
  proof: bytes("proof").notNull(),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  note: text("note"),
  submittedBy: uuid("submitted_by").notNull(),
  reviewedBy: uuid("reviewed_by"),
  reviewedAt: at("reviewed_at"),
  /** The plan's new end date, saved when approved. */
  periodEndsAt: at("period_ends_at"),
  createdAt: createdAt(),
}, (t) => [
  index().on(t.tenantId, t.createdAt),
  index().on(t.status, t.createdAt),
  uniqueIndex("payment_reference_once").on(t.referenceKey).where(sql`${t.status} <> 'rejected'`),
  check("payment_months", sql`(${t.kind} = 'plan' and ${t.months} in (1, 3, 6, 12)) or (${t.kind} = 'addons' and ${t.months} = 0)`),
  check("payment_status", sql`${t.status} in ('pending', 'approved', 'rejected')`),
  check("payment_method", sql`${t.method} in ('gcash', 'bank')`),
]);

export const subscriptions = pgTable("subscriptions", {
  tenantId: tenantId().primaryKey(),
  planId: text("plan_id").notNull().references(() => plans.id),
  /** After this time the shop is treated as Free. null = never ends. */
  endsAt: at("ends_at"),
  isTrial: boolean("is_trial").notNull().default(false),
});

/** Features bought on top of the plan. */
export const subscriptionAddons = pgTable("subscription_addons", {
  tenantId: tenantId(),
  featureKey: text("feature_key").$type<FeatureKey>().notNull().references(() => features.key),
  /** null = ends with the plan. A date is set when a renewal leaves the add-on out: it runs to the end of what was paid. */
  endsAt: at("ends_at"),
}, (t) => [primaryKey({ columns: [t.tenantId, t.featureKey] })]);

/** An admin's decision for one shop. It wins over the plan. */
export const tenantFeatures = pgTable("tenant_features", {
  tenantId: tenantId(),
  featureKey: text("feature_key").$type<FeatureKey>().notNull().references(() => features.key),
  allowed: boolean("allowed").notNull(),
  endsAt: at("ends_at"),
  reason: text("reason").notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.tenantId, t.featureKey] })]);

/** Owners who tapped "I'm interested" on a locked feature. */
export const featureInterest = pgTable("feature_interest", {
  tenantId: tenantId(),
  featureKey: text("feature_key").$type<FeatureKey>().notNull().references(() => features.key),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.tenantId, t.featureKey] })]);

/** userId is the Supabase Auth user id. */
export const tenantUsers = pgTable("tenant_users", {
  tenantId: tenantId(),
  userId: uuid("user_id").notNull(),
  role: text("role").$type<"owner" | "manager">().notNull(),
}, (t) => [primaryKey({ columns: [t.tenantId, t.userId] }), index().on(t.userId)]);

export const branches = pgTable("branches", {
  id: id(), tenantId: tenantId(), name: text("name").notNull(), createdAt: createdAt(),
}, (t) => [unique("branches_tenant_id_id").on(t.tenantId, t.id)]);

export const staff = pgTable("staff", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  role: text("role").$type<"staff" | "manager">().notNull().default("staff"),
  pinHash: text("pin_hash").notNull(),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: at("locked_until"),
  active: boolean("active").notNull().default(true),
}, (t) => [unique("staff_tenant_id_id").on(t.tenantId, t.id)]);

export const staffDevices = pgTable("staff_devices", {
  id: id(),
  tenantId: tenantId(),
  branchId: uuid("branch_id").notNull(),
  name: text("name").notNull(),
  /** Hash of the one-time pairing code, then of the device's own secret. */
  tokenHash: text("token_hash").notNull().unique(),
  pairedAt: at("paired_at"),
  pairingExpiresAt: at("pairing_expires_at"),
  revokedAt: at("revoked_at"),
}, (t) => [
  unique("staff_devices_tenant_id_id").on(t.tenantId, t.id),
  foreignKey({ columns: [t.tenantId, t.branchId], foreignColumns: [branches.tenantId, branches.id] }),
]);

/* ---------- Customers ---------- */

export const memberships = pgTable("memberships", {
  id: id(),
  tenantId: tenantId(),
  walletId: uuid("wallet_id").references(() => wallets.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  createdAt: createdAt(),
  /** Set when the customer is removed. Name and number are wiped; the visit history stays, linked to no one. */
  removedAt: at("removed_at"),
}, (t) => [
  unique("memberships_tenant_id_id").on(t.tenantId, t.id),
  unique("memberships_tenant_phone").on(t.tenantId, t.phone),
  index().on(t.walletId),
]);

export const consents = pgTable("consents", {
  id: id(),
  tenantId: tenantId(),
  membershipId: uuid("membership_id").notNull(),
  kind: text("kind").$type<"privacy" | "marketing">().notNull(),
  noticeVersion: text("notice_version").notNull(),
  grantedAt: at("granted_at").notNull().defaultNow(),
  withdrawnAt: at("withdrawn_at"),
}, (t) => [
  index().on(t.tenantId, t.membershipId),
  foreignKey({ columns: [t.tenantId, t.membershipId], foreignColumns: [memberships.tenantId, memberships.id] }).onDelete("cascade"),
]);

export type ReviewStatus = "pending" | "approved" | "rejected";

/**
 * One review per card, written only after a real visit. The shop approves it before the public sees it.
 * Editing sends it back for approval. Removed with the customer's details when the card is removed.
 */
export const reviews = pgTable("reviews", {
  id: id(),
  tenantId: tenantId(),
  membershipId: uuid("membership_id").notNull().unique(),
  rating: integer("rating").notNull(),
  body: text("body").notNull().default(""),
  /** "Ana R.": saved when written, so a later name change or removal never shows more. */
  displayName: text("display_name").notNull(),
  status: text("status").$type<ReviewStatus>().notNull().default("pending"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
  reviewedAt: at("reviewed_at"),
}, (t) => [
  index("reviews_shop_status").on(t.tenantId, t.status, t.updatedAt),
  check("reviews_rating", sql`${t.rating} between 1 and 5`),
  check("reviews_status", sql`${t.status} in ('pending', 'approved', 'rejected')`),
  foreignKey({ columns: [t.tenantId, t.membershipId], foreignColumns: [memberships.tenantId, memberships.id] }).onDelete("cascade"),
]);

export const recoveryTokens = pgTable("recovery_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  tenantId: tenantId(),
  membershipId: uuid("membership_id").notNull(),
  staffId: uuid("staff_id").notNull(),
  expiresAt: at("expires_at").notNull(),
  usedAt: at("used_at"),
}, (t) => [
  foreignKey({ columns: [t.tenantId, t.membershipId], foreignColumns: [memberships.tenantId, memberships.id] }).onDelete("cascade"),
  foreignKey({ columns: [t.tenantId, t.staffId], foreignColumns: [staff.tenantId, staff.id] }),
]);

/* ---------- Loyalty ---------- */

export const programs = pgTable("programs", {
  id: id(),
  tenantId: tenantId(),
  type: text("type").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
}, (t) => [
  unique("programs_tenant_id_id").on(t.tenantId, t.id),
  uniqueIndex("programs_one_active").on(t.tenantId).where(sql`${t.active}`),
]);

/** Editing a program adds a version. The highest version applies. */
export const programVersions = pgTable("program_versions", {
  id: id(),
  tenantId: tenantId(),
  programId: uuid("program_id").notNull(),
  version: integer("version").notNull(),
  config: jsonb("config").notNull(),
  createdAt: createdAt(),
}, (t) => [
  unique("program_versions_tenant_id_id").on(t.tenantId, t.id),
  unique("program_versions_number").on(t.programId, t.version),
  foreignKey({ columns: [t.tenantId, t.programId], foreignColumns: [programs.tenantId, programs.id] }).onDelete("cascade"),
]);

export const rewards = pgTable("rewards", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  details: text("details").notNull().default(""),
  cost: integer("cost").notNull(),
  active: boolean("active").notNull().default(true),
}, (t) => [unique("rewards_tenant_id_id").on(t.tenantId, t.id), check("rewards_cost_positive", sql`${t.cost} > 0`)]);

export const tiers = pgTable("tiers", {
  id: id(),
  tenantId: tenantId(),
  name: text("name").notNull(),
  minVisits: integer("min_visits").notNull(),
  windowMonths: integer("window_months").notNull().default(12),
  /** 150 = earns 1.5x */
  multiplierPercent: integer("multiplier_percent").notNull().default(100),
  perks: text("perks").notNull().default(""),
}, (t) => [index().on(t.tenantId), check("tiers_multiplier_range", sql`${t.multiplierPercent} between 100 and 1000`)]);

export type LedgerKind = "earn" | "redeem" | "expire" | "reverse";

/** Append-only: the app role may insert and read, never update or delete. */
export const ledgerEntries = pgTable("ledger_entries", {
  id: id(),
  tenantId: tenantId(),
  membershipId: uuid("membership_id").notNull(),
  kind: text("kind").$type<LedgerKind>().notNull(),
  units: integer("units").notNull(),
  quantityMilli: integer("quantity_milli"),
  amountCentavos: integer("amount_centavos"),
  programVersionId: uuid("program_version_id"),
  rewardId: uuid("reward_id"),
  reversesId: uuid("reverses_id").unique(),
  reason: text("reason"),
  staffId: uuid("staff_id"),
  approvedById: uuid("approved_by_id"),
  deviceId: uuid("device_id"),
  branchId: uuid("branch_id"),
  idempotencyKey: text("idempotency_key").notNull(),
  expiresAt: at("expires_at"),
  createdAt: createdAt(),
}, (t) => [
  unique("ledger_idempotency").on(t.tenantId, t.idempotencyKey),
  unique("ledger_tenant_id_id").on(t.tenantId, t.id),
  index("ledger_member_time").on(t.tenantId, t.membershipId, t.createdAt),
  foreignKey({ columns: [t.tenantId, t.membershipId], foreignColumns: [memberships.tenantId, memberships.id] }),
  foreignKey({ columns: [t.tenantId, t.programVersionId], foreignColumns: [programVersions.tenantId, programVersions.id] }),
  foreignKey({ columns: [t.tenantId, t.rewardId], foreignColumns: [rewards.tenantId, rewards.id] }),
  foreignKey({ columns: [t.tenantId, t.reversesId], foreignColumns: [t.tenantId, t.id] }),
  foreignKey({ columns: [t.tenantId, t.staffId], foreignColumns: [staff.tenantId, staff.id] }),
  foreignKey({ columns: [t.tenantId, t.approvedById], foreignColumns: [staff.tenantId, staff.id] }),
  foreignKey({ columns: [t.tenantId, t.deviceId], foreignColumns: [staffDevices.tenantId, staffDevices.id] }),
  foreignKey({ columns: [t.tenantId, t.branchId], foreignColumns: [branches.tenantId, branches.id] }),
]);

/** Cached ledger total. Its row lock also serialises every action on one card. */
export const balances = pgTable("balances", {
  membershipId: uuid("membership_id").primaryKey(),
  tenantId: tenantId(),
  units: integer("units").notNull().default(0),
  lastEarnedAt: at("last_earned_at"),
  /** Rewards already given on this round of the card without using stamps. Worked out from the history: see claimedNow. */
  claimed: jsonb("claimed").$type<string[]>().notNull().default([]),
  /** When the owner last opened a reminder text for this customer. */
  remindedAt: at("reminded_at"),
}, (t) => [
  check("balances_not_negative", sql`${t.units} >= 0`),
  index("balances_last_earned").on(t.tenantId, t.lastEarnedAt),
  foreignKey({ columns: [t.tenantId, t.membershipId], foreignColumns: [memberships.tenantId, memberships.id] }).onDelete("cascade"),
]);

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  tenantId: tenantId(),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  detail: jsonb("detail").notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index().on(t.tenantId, t.createdAt)]);
