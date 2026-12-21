import { AppError } from "./errors";

/** Turns typed text into an exact whole number of small units, with no floating point. "8.5" at 3 decimals = 8500. */
export function parseFixed(input: string, decimals: number): number {
  const m = /^(\d{1,7})(?:\.(\d*))?$/.exec(input.trim().replace(/,/g, ""));
  if (!m || (m[2]?.length ?? 0) > decimals) throw new AppError("number_invalid", `Enter a number with up to ${decimals} decimals.`);
  return Number(m[1]! + (m[2] ?? "").padEnd(decimals, "0"));
}
export const toCentavos = (s: string) => parseFixed(s, 2);
export const toMilli = (s: string) => parseFixed(s, 3);
export const peso = (c: number) =>
  "₱" + (c / 100).toLocaleString("en-PH", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
export const fromMilli = (m: number) => String(m / 1000);
