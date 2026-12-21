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
