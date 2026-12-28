import { z } from "zod";

const whole = z.number().int().positive().max(1_000_000_000);

/** Shared by every type. Going over a maximum needs a manager's PIN. */
const limits = {
  /** Shortest time between two earns on one card. 0 = no limit. */
  minMinutesBetween: z.number().int().min(0).max(10_080).default(0),
  expiryDays: z.number().int().min(1).max(3650).nullable().default(null),
  /** Rewards along the way: only the last one uses up stamps and starts the card again. See rewardStates. */
  along: z.boolean().default(false),
};

export const programConfig = z.discriminatedUnion("type", [
  z.object({ type: z.literal("visit_stamp"), stampsPerVisit: z.number().int().min(1).max(20).default(1), ...limits }),
  z.object({
    type: z.literal("quantity_stamp"),
    /** e.g. "kg", "load", "wash" */
    unitLabel: z.string().trim().min(1).max(20),
    /** Thousandths, so 8 kg = 8000 */
    milliPerStamp: whole,
    maxMilli: whole,
    ...limits,
  }),
  z.object({ type: z.literal("spend_points"), centavosPerPoint: whole, maxCentavos: whole, ...limits }),
]);

export type ProgramConfig = z.infer<typeof programConfig>;
export type ProgramType = ProgramConfig["type"];
export const unitName = (type: ProgramType, n = 2) => (type === "spend_points" ? "point" : "stamp") + (n === 1 ? "" : "s");
