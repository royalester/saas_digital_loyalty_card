import { karatula } from "./karatula";
import { linya } from "./linya";
import { resibo } from "./resibo";
import type { Theme } from "./types";

/** To add a theme: create its folder, then list it here. */
export const themes: Record<string, Theme> = { karatula, resibo, linya };
export const getTheme = (id: string): Theme => (Object.hasOwn(themes, id) ? themes[id]! : karatula);
