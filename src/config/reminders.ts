export type Reminder = { on: boolean; days: number; text: string };
export const REMINDER_DAYS = { min: 3, max: 365, usual: 14 };
/** Customers read this one, so it's the same whichever language the owner uses. */
export const REMINDER_TEXT = "Hi {name}! Matagal-tagal na mula noong huli kang bumisita sa {shop}. Balik ka soon, naghihintay ang loyalty card mo!";

export const reminderOf = (saved: Partial<Reminder>): Reminder => ({ on: saved.on ?? true, days: saved.days ?? REMINDER_DAYS.usual, text: saved.text || REMINDER_TEXT });
/** Fills in {name} (first name only) and {shop}. */
export const reminderText = (text: string, name: string, shop: string) =>
  text.replace(/\{(name|shop)\}/g, (_, k: string) => (k === "name" ? (name.trim().split(/\s+/)[0] ?? "") : shop));
