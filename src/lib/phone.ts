import { AppError } from "./errors";

/** Accepts 0917 555 0142, 917..., 63917... or +63917... and returns +639175550142. */
export function normalizePhone(input: string): string {
  const m = /^(?:\+?63|0)?(9\d{9})$/.exec(input.replace(/[\s().-]/g, ""));
  if (!m) throw new AppError("phone_invalid", "Enter a Philippine mobile number, like 0917 555 0142.");
  return `+63${m[1]}`;
}
export const localPhone = (e164: string) => e164.replace(/^\+63(\d{3})(\d{3})(\d{4})$/, "0$1 $2 $3");
export const maskPhone = (e164: string) => `•••• ${e164.slice(-4)}`;
