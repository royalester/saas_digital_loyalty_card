import type { PaymentItem } from "@/db/schema";

/** Shared by the payment form and the server, so the total on screen is worked out the same way as the one saved. */
export type PriceOf = { key: string; name: string; centavos: number };
export type QuoteInput = {
  kind: "plan" | "addons";
  plan: PriceOf;
  months: number;
  addons: PriceOf[];
  /** Days still paid for on this same plan. 0 when it's a new plan, a trial, or already over. */
  daysLeft: number;
  /** Of those days, how many each add-on the shop already has is paid for. */
  covered: Record<string, number>;
};

/** Part of a month, to the nearest peso: 365 days are 12 months. */
export const forDays = (centavos: number, days: number) => (days <= 0 ? 0 : Math.max(100, Math.round((centavos * days * 12) / 365 / 100) * 100));

export function quote(q: QuoteInput): { items: PaymentItem[]; total: number } {
  const items: PaymentItem[] = q.kind === "plan" ? [{ kind: "plan", key: q.plan.key, name: q.plan.name, centavos: q.plan.centavos * q.months }] : [];
  for (const a of q.addons) {
    // Added early, an add-on starts now, so the days before the renewal starts are charged too.
    const days = Math.max(0, q.daysLeft - (q.covered[a.key] ?? 0));
    const months = q.kind === "plan" ? a.centavos * q.months : 0;
    items.push({ kind: "addon", key: a.key, name: a.name, centavos: months + forDays(a.centavos, days), ...(days > 0 ? { days } : {}) });
  }
  return { items, total: items.reduce((n, i) => n + i.centavos, 0) };
}
