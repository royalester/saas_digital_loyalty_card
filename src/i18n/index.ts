import * as en from "./en";
import * as fil from "./fil";

export type Lang = "en" | "fil";
export type Dict = typeof en;
export const LANGS: Lang[] = ["en", "fil"];
export const dicts: Record<Lang, Dict> = { en, fil };
export const toLang = (v: string | undefined): Lang => (v === "fil" ? "fil" : "en");
/** Dates and numbers follow the chosen language; times are always Manila's. */
export const locale = (lang: Lang) => (lang === "fil" ? "fil-PH" : "en-PH");
export const LANG_COOKIE = "lang";
