"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useTransition, type ReactNode } from "react";
import { dicts, LANG_COOKIE, locale, type Lang } from ".";

const Ctx = createContext<Lang>("en");
export const LangProvider = ({ lang, children }: { lang: Lang; children: ReactNode }) => <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
export const useLang = () => useContext(Ctx);
export const useT = () => dicts[useContext(Ctx)];
export function useDates() {
  const l = locale(useContext(Ctx));
  return useMemo(() => {
    const make = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(l, { timeZone: "Asia/Manila", ...o });
    return { day: make({ dateStyle: "medium" }), dayTime: make({ dateStyle: "medium", timeStyle: "short" }), time: make({ timeStyle: "short" }) };
  }, [l]);
}

/** Saves the choice for a year and redraws the page in the new language. */
export function useSwitchLang() {
  const router = useRouter();
  const lang = useLang();
  const [busy, start] = useTransition();
  const next: Lang = lang === "fil" ? "en" : "fil";
  const toggle = () => {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    start(() => router.refresh());
  };
  return { lang, next, toggle, busy };
}
