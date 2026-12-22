"use server";
import { redirect } from "next/navigation";
import { run, type Result } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { limit } from "@/lib/rate-limit";
import { clientIp, ensureWallet } from "@/lib/session";
import { joinInput, joinShop, redeemRecovery } from "@/modules/customers/service";
import { findShop } from "@/modules/tenants/service";

type State = Extract<Result<never>, { ok: false }> | null;
async function shopFor(slug: string) {
  const shop = await findShop(slug);
  if (!shop) throw new AppError("shop_missing", "This shop was not found.");
  return shop;
}

export async function join(slug: string, _: State, form: FormData): Promise<State> {
  const r = await run(async () => {
    // Many customers share one shop Wi-Fi, so this limit is generous.
    await limit("join", await clientIp(), 60, 600);
    const input = joinInput.parse({ name: form.get("name") ?? "", phone: form.get("phone") ?? "", privacy: form.get("privacy") === "on", marketing: form.get("marketing") === "on" });
    const shop = await shopFor(slug);
    const done = await joinShop(shop.id, await ensureWallet(), input);
    if (done.status === "needs_recovery") throw new AppError("needs_recovery", "This number already has a card here. Ask the staff to move it to this phone.");
    return done.membershipId;
  });
  if (!r.ok) return r;
  redirect(`/wallet/${r.data}?new=1`);
}

export async function recover(slug: string, code: string): Promise<State> {
  const r = await run(async () => {
    await limit("recover", await clientIp(), 20, 600);
    return redeemRecovery((await shopFor(slug)).id, await ensureWallet(), code);
  });
  if (!r.ok) return r;
  redirect(`/wallet/${r.data}`);
}
