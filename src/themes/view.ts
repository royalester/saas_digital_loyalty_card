import { templateFor, type Emblem } from "@/config/shop-templates";
import { fromMilli, peso } from "@/lib/numbers";
import type { Card } from "@/modules/loyalty/queries";
import { rewardStates, type RewardState } from "@/modules/programs/engine";
import { unitName, type ProgramConfig } from "@/modules/programs/schema";

export type ShopView = { slug: string; name: string; emblem: Emblem; themeId: string; accent?: string; photoUrl?: string; logoUrl?: string };
export type RewardView = RewardState<{ id: string; name: string; details: string; cost: number }>;
/** Plain data shared by every theme. Themes decide how it looks, never what it means. */
export type CardView = {
  id: string;
  shop: ShopView;
  customer: string;
  cardNo: string;
  kind: "stamps" | "points";
  balance: number;
  goal: RewardView | null;
  /** Rewards along the way: earlier ones don't use stamps, and the last one starts the card again. */
  along: boolean;
  /** How many stamps the drawn card holds. 0 = no reward to work towards. */
  size: number;
  ready: RewardView[];
  milestones: number[];
  tier: string | null;
  rule: string;
  remaining: string;
  /** Date of each stamp held, oldest first. */
  marks: string[];
  visits: { id: string; date: string; detail: string; units: string }[];
  /** Every reward, cheapest first, for the list under the card. */
  rewards: RewardView[];
  /** The last 10 entries, newest first. `what` is the reward name or the amount, if any. */
  log: { id: string; at: string; kind: "earn" | "redeem" | "expire"; what: string | null; units: number }[];
};

type Shop = Card["shop"];
export const toShopView = (s: Shop): ShopView => ({
  slug: s.slug, name: s.name, emblem: templateFor(s.shopType).emblem, themeId: s.themeId,
  accent: s.themeOptions.accent, photoUrl: s.themeOptions.photoUrl, logoUrl: s.themeOptions.logoUrl,
});

export function ruleText(c: ProgramConfig): string {
  if (c.type === "visit_stamp") return `${c.stampsPerVisit} ${unitName(c.type, c.stampsPerVisit)} every visit`;
  if (c.type === "spend_points") return `1 point for every ${peso(c.centavosPerPoint)}`;
  return c.milliPerStamp === 1000 ? `1 stamp for every ${c.unitLabel}` : `1 stamp for every ${fromMilli(c.milliPerStamp)} ${c.unitLabel}`;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "Asia/Manila" });
const shortDate = (d: Date) => dateFormat.format(d).toUpperCase().replace("SEPT", "SEP");

export function toCardView(card: Card): CardView {
  const { config, balance, history, along } = card;
  const rewards = rewardStates(card.rewards.map(({ id, name, details, cost }) => ({ id, name, details, cost })), balance, along, card.claimed);
  const kind = config.type === "spend_points" ? "points" : "stamps";
  const goal = rewards.find((r) => r.cost > balance) ?? rewards.at(-1) ?? null;
  const left = goal ? Math.max(0, goal.cost - balance) : 0;
  const undone = new Set(history.map((e) => e.reversesId));
  const live = history.filter((e) => e.kind !== "reverse" && !undone.has(e.id));

  const marks: string[] = [];
  if (kind === "stamps")
    for (const e of live) if (e.kind === "earn") for (let i = 0; i < e.units && marks.length < balance; i++) marks.unshift(shortDate(e.createdAt));

  return {
    id: card.id, shop: toShopView(card.shop), customer: card.name, cardNo: card.id.slice(0, 6).toUpperCase(),
    kind, balance, goal, along, size: (along ? rewards.at(-1)?.cost : goal?.cost) ?? 0, ready: rewards.filter((r) => r.state === "ready"),
    milestones: rewards.map((r) => r.cost).filter((c) => along || !goal || c <= goal.cost),
    tier: card.tier?.name ?? null, rule: ruleText(config),
    remaining: config.type === "quantity_stamp" && config.milliPerStamp !== 1000 ? `${fromMilli(left * config.milliPerStamp)} ${config.unitLabel} more` : `${left} ${unitName(config.type, left)} to go`,
    marks,
    rewards,
    log: live.slice(0, 10).map((e) => ({
      id: e.id, at: e.createdAt.toISOString(), kind: e.kind === "redeem" ? "redeem" : e.kind === "expire" ? "expire" : "earn", units: e.units,
      what: e.kind === "redeem" ? (rewards.find((r) => r.id === e.rewardId)?.name ?? null)
        : e.quantityMilli && config.type === "quantity_stamp" ? `${fromMilli(e.quantityMilli)} ${config.unitLabel}` : e.amountCentavos ? peso(e.amountCentavos) : null,
    })),
    visits: live.slice(0, 5).reverse().map((e) => ({
      id: e.id, date: shortDate(e.createdAt), units: (e.units > 0 ? "+" : "") + e.units,
      detail: e.kind === "redeem" ? (rewards.find((r) => r.id === e.rewardId)?.name ?? "Reward") : e.kind === "expire" ? "Expired"
        : e.quantityMilli && config.type === "quantity_stamp" ? `${fromMilli(e.quantityMilli)} ${config.unitLabel}` : e.amountCentavos ? peso(e.amountCentavos) : "Visit",
    })),
  };
}

/** A partly filled card for the dashboard preview. */
export function sampleView(shop: Shop, config: ProgramConfig, rewards: Card["rewards"], along = false): CardView {
  const balance = Math.floor((rewards[0]?.cost ?? 0) * 0.6);
  const earn: Card["history"][number] = {
    id: "sample", tenantId: shop.id, membershipId: "", kind: "earn", units: balance, createdAt: new Date(), idempotencyKey: "",
    quantityMilli: config.type === "quantity_stamp" ? balance * config.milliPerStamp : null,
    amountCentavos: config.type === "spend_points" ? balance * config.centavosPerPoint : null,
    programVersionId: null, rewardId: null, reversesId: null, reason: null, staffId: null, approvedById: null, deviceId: null, branchId: null, expiresAt: null,
  };
  return toCardView({ id: "000000", name: "Ana Reyes", phone: "", balance, claimed: [], along, shop, config, rewards, tier: null, history: balance ? [earn] : [] });
}
