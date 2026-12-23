import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { dicts, LANG_COOKIE, locale, toLang, type Lang } from ".";

/** The visitor's chosen language. English until they switch. */
export const getLang = cache(async (): Promise<Lang> => {
  try {
    return toLang((await cookies()).get(LANG_COOKIE)?.value);
  } catch {
    return "en"; // Outside a request, such as in tests and scripts.
  }
});
export const getT = async () => dicts[await getLang()];

/** Date formatters in the visitor's language, always in Manila time. */
export async function dates() {
  const l = locale(await getLang());
  const make = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(l, { timeZone: "Asia/Manila", ...o });
  return { day: make({ dateStyle: "medium" }), long: make({ dateStyle: "long" }), dayTime: make({ dateStyle: "medium", timeStyle: "short" }), time: make({ timeStyle: "short" }) };
}

/** "Dec 2026", for reviews: enough to show they're recent without pinning down a visit. */
export async function monthYear() {
  return new Intl.DateTimeFormat(locale(await getLang()), { timeZone: "Asia/Manila", month: "short", year: "numeric" });
}
