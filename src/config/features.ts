/**
 * Every feature an admin can switch, put in plans and price. The switches, prices and plans live in the database.
 * To add one: list it here, describe it in i18n (features.items), insert its row in a migration, and check it with
 * assertFeature or hasFeature wherever the feature does its work.
 */
export const FEATURES = ["designs", "reviews", "levels", "export", "along", "reminders", "details"] as const;
export type FeatureKey = (typeof FEATURES)[number];
export const isFeature = (v: unknown): v is FeatureKey => (FEATURES as readonly unknown[]).includes(v);

/**
 * Why a feature is on or off for one shop, in the order the rules apply:
 * off everywhere, then this shop's override, then its plan or a paid add-on, then locked.
 */
export type Access = "off" | "allowed" | "blocked" | "plan" | "addon" | "locked";
export const isOn = (a: Access) => a === "allowed" || a === "plan" || a === "addon";
/** Only locked features are advertised. Ones Konek+ turned off are not something the owner can buy. */
export const isHidden = (a: Access) => a === "off" || a === "blocked";

export type AccessFacts = { enabled: boolean; override: boolean | null; inPlan: boolean; addon: boolean };
export function decideAccess(f: AccessFacts): Access {
  if (!f.enabled) return "off";
  if (f.override !== null) return f.override ? "allowed" : "blocked";
  if (f.inPlan) return "plan";
  return f.addon ? "addon" : "locked";
}

/** Admin wording that replaces the built-in name or description, per language. Empty means the built-in text. */
export type FeatureCopy = { en?: { name?: string; text?: string }; fil?: { name?: string; text?: string } };

/** New shops try Pro and ended plans become Free, and the Terms name both, so neither can be renamed or retired. */
export const FIXED_PLANS = ["free", "pro"];
