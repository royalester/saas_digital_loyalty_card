import "server-only";
import { z } from "zod";
import { withWallet } from "@/db/with-tenant";
import { currentWallet } from "@/lib/session";
import { signCard } from "@/lib/tokens";
import { getCard } from "@/modules/loyalty/queries";
import { toCardView } from "@/themes/view";

/** Returns null unless this phone holds the card. */
export async function loadCard(id: string) {
  const wallet = await currentWallet();
  if (!wallet || !z.uuid().safeParse(id).success) return null;
  const card = await withWallet(wallet, (tx) => getCard(tx, id));
  return card && { view: toCardView(card), token: signCard(card.shop.id, card.id) };
}
