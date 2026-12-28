export const brand = {
  name: "Konek+ Rewards",
  shortName: "Konek+",
  slug: "konekplus",
  tagline: "Loyalty cards your customers can't leave at home.",
} as const;

/**
 * Facts the Privacy notice and Terms rely on. Fill in every value in [brackets] before the public launch:
 * the "Draft" banner on both pages disappears by itself once none are left.
 * Changing what the notice says? Update `noticeVersion` and `updated`; new cards record the version they agreed to.
 */
const contact = {
  company: "[Registered business name]",
  address: "[Business address, city, Philippines]",
  privacyEmail: "[privacy@your-domain.ph]",
  dpoName: "[Name of Data Protection Officer]",
  /** City whose courts hear disputes under the Terms. */
  venue: "[City]",
};
export const legal = {
  ...contact,
  noticeVersion: "2026-12.2",
  termsVersion: "2026-12.2",
  /** Shown as "Last updated". */
  updated: "2026-12-23",
  /** Cards with no visit for this long are anonymised by the daily clean-up. */
  retentionYears: 2,
  /** Wallet sign-in cookie lifetime, in days. Matches WALLET_SECONDS. */
  walletCookieDays: 400,
  hosting: [
    { name: "Vercel Inc.", role: { en: "Runs the website", fil: "Nagpapatakbo ng website" }, where: "Singapore" },
    { name: "Supabase Inc.", role: { en: "Stores the data and owner sign-ins", fil: "Nag-iimbak ng data at sign-in ng owners" }, where: "Singapore" },
  ],
  regulator: { name: "National Privacy Commission", url: "https://privacy.gov.ph", email: "complaints@privacy.gov.ph" },
  ready: Object.values(contact).every((v) => !v.startsWith("[")),
};
