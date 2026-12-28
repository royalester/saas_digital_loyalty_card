import { AppError } from "@/lib/errors";
import type { ProgramConfig } from "./schema";

/** Pure rules only: no database, no clock. Everything here is a whole number. */

export type EarnEvent = { quantityMilli?: number; amountCentavos?: number };
export type EarnResult = { units: number; baseUnits: number; overLimit: boolean };

const positive = (n: number | undefined, message: string) => {
  if (n === undefined || !Number.isSafeInteger(n) || n <= 0) throw new AppError("earn_input", message);
  return n;
};

export function computeEarn(config: ProgramConfig, event: EarnEvent, multiplierPercent = 100): EarnResult {
  let baseUnits: number;
  let overLimit = false;
  switch (config.type) {
    case "visit_stamp":
      baseUnits = config.stampsPerVisit;
      break;
    case "quantity_stamp": {
      const q = positive(event.quantityMilli, `Enter how many ${config.unitLabel}.`);
      baseUnits = Math.floor(q / config.milliPerStamp);
      overLimit = q > config.maxMilli;
      break;
    }
    case "spend_points": {
      const a = positive(event.amountCentavos, "Enter the amount paid.");
      baseUnits = Math.floor(a / config.centavosPerPoint);
      overLimit = a > config.maxCentavos;
      break;
    }
  }
  return { baseUnits, units: Math.floor((baseUnits * multiplierPercent) / 100), overLimit };
}

/** visitsWithin(months) returns the visits in that rolling window. Highest qualifying tier wins. */
export function pickTier<T extends { minVisits: number; windowMonths: number }>(tiers: T[], visitsWithin: (months: number) => number): T | null {
  return [...tiers].sort((a, b) => b.minVisits - a.minVisits).find((t) => visitsWithin(t.windowMonths) >= t.minVisits) ?? null;
}

export type Lot = { id: string; kind: "earn" | "redeem" | "expire" | "reverse"; units: number; reversesId: string | null; expiresAt: Date | null };

/**
 * Units to expire now. Oldest units are always spent first, so whatever was already
 * redeemed or expired is taken off the expired total. Reversed entries count for nothing.
 */
export function unitsToExpire(entries: Lot[], now: Date): number {
  const reversed = new Set(entries.map((e) => e.reversesId).filter(Boolean));
  let due = 0;
  let used = 0;
  for (const e of entries) {
    if (e.kind === "reverse" || reversed.has(e.id)) continue;
    if (e.kind === "earn") due += e.expiresAt && e.expiresAt <= now ? e.units : 0;
    else used -= e.units;
  }
  return Math.max(0, due - used);
}

export type RewardState<T> = T & { state: "ready" | "claimed" | "waiting"; /** Stamps taken off the card when it's given. */ spends: number };
/**
 * What the card can claim now. `rewards` runs from cheapest to most expensive.
 * Normally each reward uses up its cost. "Along the way", the earlier ones are free stops claimed once per round,
 * and the last one takes its cost off and starts the next round.
 */
export function rewardStates<T extends { id: string; cost: number }>(rewards: T[], balance: number, along: boolean, claimed: string[]): RewardState<T>[] {
  return rewards.map((r, i) => {
    const stop = along && i < rewards.length - 1;
    return { ...r, spends: stop ? 0 : r.cost, state: stop && claimed.includes(r.id) ? "claimed" : r.cost <= balance ? "ready" : "waiting" };
  });
}

type Step = Omit<Lot, "expiresAt"> & { rewardId: string | null; createdAt: Date };
/** Rewards given in the card's current round. A reward that used stamps ends the round, and so does running out through expiry. */
export function claimedNow(entries: Step[]): string[] {
  const reversed = new Set(entries.map((e) => e.reversesId).filter(Boolean));
  // Expiry is saved with the same time as the visit that follows it.
  const turn = { expire: 0, earn: 1, redeem: 2, reverse: 3 };
  let claimed: string[] = [], held = 0;
  for (const e of [...entries].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || turn[a.kind] - turn[b.kind])) {
    if (e.kind === "reverse" || reversed.has(e.id)) continue;
    held += e.units;
    if (e.kind === "redeem") claimed = e.units === 0 && e.rewardId ? [...claimed, e.rewardId] : [];
    else if (e.kind === "expire" && held <= 0) claimed = [];
  }
  return claimed;
}
