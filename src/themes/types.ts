import type { ReactNode } from "react";
import type { CardView, RewardView, ShopView } from "./view";

export type Theme = {
  id: string;
  label: string;
  defaultAccent: string;
  /** Font variables plus the theme's root class. */
  className: string;
  joinText: { title: string; name: string; phone: string; submit: string; privacy: (shop: string) => string };
  Join: (p: { shop: ShopView; rule: string; children: ReactNode }) => ReactNode;
  /** `added` is how many units just arrived, so the theme can play its stamping motion. */
  Card: (p: { view: CardView; qr: ReactNode; added: number }) => ReactNode;
  Reward: (p: { view: CardView; reward: RewardView }) => ReactNode;
  /** Printed for the counter. `offer` is two short lines. */
  Poster: (p: { shop: ShopView; offer: [string, string]; qr: ReactNode }) => ReactNode;
};
