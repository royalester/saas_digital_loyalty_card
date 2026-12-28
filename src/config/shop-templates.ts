import type { ProgramConfig } from "@/modules/programs/schema";

export type Emblem = "cup" | "tea" | "washer" | "scissors" | "car" | "bag";
export type ThemeId = "karatula" | "resibo" | "linya";
type Template = {
  label: string;
  emblem: Emblem;
  theme: ThemeId;
  program: ProgramConfig;
  rewards: { name: string; details: string; cost: number }[];
  tiers?: { name: string; minVisits: number; multiplierPercent: number; perks: string }[];
};
const open = { minMinutesBetween: 0, expiryDays: null, along: false };

/** Starting points only: owners can change every value. Add a shop type here, not in the code. */
const templates = {
  cafe: {
    label: "Cafe", emblem: "cup", theme: "karatula",
    program: { type: "visit_stamp", stampsPerVisit: 1, minMinutesBetween: 30, expiryDays: null, along: false },
    rewards: [{ name: "Libreng kape", details: "Kahit anong 12 oz", cost: 10 }],
  },
  milktea: {
    label: "Milk tea shop", emblem: "tea", theme: "karatula",
    program: { type: "quantity_stamp", unitLabel: "cup", milliPerStamp: 1000, maxMilli: 20_000, ...open },
    rewards: [{ name: "Free milk tea", details: "Any regular size", cost: 10 }],
  },
  laundry: {
    label: "Laundry shop", emblem: "washer", theme: "resibo",
    program: { type: "quantity_stamp", unitLabel: "kg", milliPerStamp: 8000, maxMilli: 60_000, ...open },
    rewards: [{ name: "1 free wash", details: "Up to 8 kg", cost: 8 }],
  },
  barber: {
    label: "Barbershop", emblem: "scissors", theme: "karatula",
    program: { type: "visit_stamp", stampsPerVisit: 1, minMinutesBetween: 60, expiryDays: null, along: false },
    rewards: [{ name: "Free haircut", details: "Regular cut", cost: 8 }],
  },
  carwash: {
    label: "Car wash", emblem: "car", theme: "resibo",
    program: { type: "quantity_stamp", unitLabel: "wash", milliPerStamp: 1000, maxMilli: 10_000, ...open },
    rewards: [{ name: "Free car wash", details: "Sedan or motorcycle", cost: 8 }],
  },
  salon: {
    label: "Salon", emblem: "scissors", theme: "linya",
    program: { type: "spend_points", centavosPerPoint: 5000, maxCentavos: 2_000_000, minMinutesBetween: 0, expiryDays: 365, along: false },
    rewards: [
      { name: "₱100 off", details: "Any service", cost: 200 },
      { name: "Free hair treatment", details: "Show this to your stylist", cost: 400 },
    ],
    tiers: [
      { name: "Silver", minVisits: 6, multiplierPercent: 150, perks: "Earn 1.5x points" },
      { name: "Gold", minVisits: 12, multiplierPercent: 200, perks: "Earn 2x points" },
    ],
  },
  retail: {
    label: "Retail store", emblem: "bag", theme: "linya",
    program: { type: "spend_points", centavosPerPoint: 10_000, maxCentavos: 5_000_000, minMinutesBetween: 0, expiryDays: 365, along: false },
    rewards: [{ name: "₱100 off", details: "Your next purchase", cost: 50 }],
  },
} satisfies Record<string, Template>;

export type ShopType = keyof typeof templates;
export const shopTemplates: Record<ShopType, Template> = templates;
export const shopTypes = Object.keys(templates) as [ShopType, ...ShopType[]];
export const templateFor = (s: string): Template => (Object.hasOwn(templates, s) ? shopTemplates[s as ShopType] : shopTemplates.retail);
