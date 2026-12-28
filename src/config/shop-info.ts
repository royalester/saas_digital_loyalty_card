/** What a shop tells its customers. Every part is optional, and only filled-in parts are shown. */
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Day = (typeof DAYS)[number];
/** Opening and closing time, "08:00". A closing time before the opening one runs past midnight; the same time twice means all day. */
export type Hours = Partial<Record<Day, [open: string, close: string]>>;
export type Service = { name: string; price: string; note: string };
export type ShopInfo = {
  services?: Service[];
  /** Missing days are closed. Leave the whole thing out to show no hours. */
  hours?: Hours;
  hoursNote?: string;
  phone?: string;
  email?: string;
  link?: string;
  address?: string;
  map?: string;
};
export const MAX_SERVICES = 60;

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
/** The day and time in Manila, which is always UTC+8. */
export function manilaNow(now: Date) {
  const d = new Date(now.getTime() + 8 * 3_600_000);
  return { day: DAYS[(d.getUTCDay() + 6) % 7]!, minute: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
export function isOpen(hours: Hours, now: Date) {
  const { day, minute } = manilaNow(now);
  const today = hours[day], before = hours[DAYS[(DAYS.indexOf(day) + 6) % 7]!];
  if (today) {
    const [open, close] = [minutes(today[0]), minutes(today[1])];
    if (open === close || (open < close ? minute >= open && minute < close : minute >= open)) return true;
  }
  // Still open from last night.
  return !!before && minutes(before[1]) < minutes(before[0]) && minute < minutes(before[1]);
}
/** "08:00" as "8:00 AM". */
export const clock = (t: string) => `${Number(t.slice(0, 2)) % 12 || 12}:${t.slice(3)} ${t < "12:00" ? "AM" : "PM"}`;
export const hasInfo = (i: ShopInfo) => !!(i.services?.length || i.hours || i.phone || i.email || i.link || i.address || i.map);
