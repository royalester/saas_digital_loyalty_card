"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getT } from "@/i18n/server";
import { run, type Result } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { limit } from "@/lib/rate-limit";
import { currentWallet } from "@/lib/session";
import { removeMyCard, setMyOffers } from "@/modules/customers/service";

/** Only the phone that holds the card can change it: the service checks the wallet again inside the write. */
async function onMyCard(membershipId: string, work: (wallet: string, id: string) => Promise<void>) {
  const wallet = await currentWallet();
  if (!wallet) throw new AppError("card_missing", "Card not found.");
  await limit("card-privacy", wallet, 30, 3600);
  await work(wallet, z.uuid().parse(membershipId));
  revalidatePath("/wallet", "layout");
}

export async function removeCard(membershipId: string): Promise<Result<string>> {
  const t = await getT();
  return run(async () => {
    await onMyCard(membershipId, removeMyCard);
    return t.customer.privacy.removed;
  });
}
export async function cardOffers(membershipId: string, on: boolean): Promise<Result<string>> {
  return run(async () => {
    await onMyCard(membershipId, (w, id) => setMyOffers(w, id, on === true));
    return "";
  });
}
