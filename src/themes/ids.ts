import { templateFor } from "@/config/shop-templates";

/** Kept apart from the registry so server code does not load every theme. */
export const themes = ["karatula", "resibo", "linya"] as const;

/** The design every shop of this kind has on any plan. */
export const baseTheme = (shopType: string) => templateFor(shopType).theme;
type Look = { shopType: string; themeId: string; themeOptions: { photoUrl?: string } };
/** How the shop looks right now. Without the designs feature its own choice and photo stay saved, but aren't shown. */
export function currentLook<S extends Look>(shop: S, designs: boolean): S {
  if (designs) return shop;
  const themeOptions = { ...shop.themeOptions };
  delete themeOptions.photoUrl;
  return { ...shop, themeId: baseTheme(shop.shopType), themeOptions };
}
