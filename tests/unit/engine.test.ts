import { describe, expect, it } from "vitest";
import { shopTemplates } from "@/config/shop-templates";
import { toCentavos, toMilli } from "@/lib/numbers";
import { normalizePhone } from "@/lib/phone";
import { computeEarn, pickTier, unitsToExpire, type Lot } from "@/modules/programs/engine";
import { programConfig } from "@/modules/programs/schema";

const laundry = shopTemplates.laundry.program;
const salon = shopTemplates.salon.program;

describe("computeEarn", () => {
  it("gives stamps per visit", () => expect(computeEarn(shopTemplates.cafe.program, {}).units).toBe(1));
  it.each([["24", 3], ["23.999", 2], ["8", 1], ["7.9", 0]])("laundry: %s kg = %i stamps", (kg, n) =>
    expect(computeEarn(laundry, { quantityMilli: toMilli(kg) }).units).toBe(n));
  it.each([["500", 100, 10], ["500", 150, 15], ["549.99", 100, 10], ["150", 150, 4], ["49.99", 200, 0]])("salon: ₱%s at %i%% = %i points", (p, m, n) =>
    expect(computeEarn(salon, { amountCentavos: toCentavos(p) }, m).units).toBe(n));
  it("flags amounts above the limit", () => {
    expect(computeEarn(laundry, { quantityMilli: 60_000 }).overLimit).toBe(false);
    expect(computeEarn(laundry, { quantityMilli: 60_001 }).overLimit).toBe(true);
  });
  it.each([undefined, 0, -1, 1.5, NaN])("rejects quantity %s", (q) => expect(() => computeEarn(laundry, { quantityMilli: q })).toThrow());
  it("every template is valid", () => {
    for (const t of Object.values(shopTemplates)) expect(programConfig.parse(t.program)).toEqual(t.program);
  });
});

describe("pickTier", () => {
  const tiers = [{ name: "Silver", minVisits: 6, windowMonths: 12 }, { name: "Gold", minVisits: 12, windowMonths: 12 }];
  it.each([[5, undefined], [6, "Silver"], [11, "Silver"], [12, "Gold"]])("%i visits", (v, name) => expect(pickTier(tiers, () => v)?.name).toBe(name));
});

describe("unitsToExpire", () => {
  const now = new Date("2026-12-21"), past = new Date("2026-12-01"), later = new Date("2027-12-01");
  const e = (id: string, kind: Lot["kind"], units: number, expiresAt: Date | null = null, reversesId: string | null = null): Lot => ({ id, kind, units, expiresAt, reversesId });
  it("expires only old points", () => expect(unitsToExpire([e("a", "earn", 10, past), e("b", "earn", 5, later)], now)).toBe(10));
  it("counts spending against the oldest first", () => expect(unitsToExpire([e("a", "earn", 10, past), e("b", "earn", 5, later), e("c", "redeem", -7)], now)).toBe(3));
  it("does not expire twice", () => expect(unitsToExpire([e("a", "earn", 10, past), e("x", "expire", -10)], now)).toBe(0));
  it("ignores reversed entries", () => expect(unitsToExpire([e("a", "earn", 10, past), e("r", "reverse", -10, null, "a")], now)).toBe(0));
});

describe("input parsing", () => {
  it("keeps money exact", () => { expect(toCentavos("1,234.5")).toBe(123450); expect(toCentavos("0.29")).toBe(29); });
  it.each(["", "abc", "-5", "1.234", "1e5"])("rejects amount %j", (s) => expect(() => toCentavos(s)).toThrow());
  it.each(["0917 555 0142", "9175550142", "+63 917 555 0142", "63917-555-0142"])("normalises %s", (s) => expect(normalizePhone(s)).toBe("+639175550142"));
  it.each(["0217555014", "12345", "091755501420"])("rejects phone %s", (s) => expect(() => normalizePhone(s)).toThrow());
});
