import "server-only";
import { cookies, headers } from "next/headers";
import { walletFromToken, WALLET_SECONDS, createWallet } from "@/modules/customers/service";
import { deviceFromToken, type Actor } from "@/modules/staff/service";
import { readStaff, signStaff, STAFF_SESSION_SECONDS } from "./tokens";

const WALLET = "konek_wallet", DEVICE = "konek_device", STAFF = "konek_staff";
const options = (maxAge: number, path = "/") => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path, maxAge });

export async function currentWallet() {
  const token = (await cookies()).get(WALLET)?.value;
  return token ? walletFromToken(token) : null;
}
/** Only from a server action: it may set a cookie. */
export async function ensureWallet() {
  const existing = await currentWallet();
  if (existing) return existing;
  const { walletId, token } = await createWallet();
  (await cookies()).set(WALLET, token, options(WALLET_SECONDS));
  return walletId;
}
export async function currentDevice() {
  const token = (await cookies()).get(DEVICE)?.value;
  return token ? deviceFromToken(token) : null;
}
export const saveDevice = async (token: string) => (await cookies()).set(DEVICE, token, options(400 * 86_400, "/staff"));
export const saveStaff = async (actor: Actor) => (await cookies()).set(STAFF, await signStaff(actor), options(STAFF_SESSION_SECONDS, "/staff"));
export const clearStaff = async () => (await cookies()).set(STAFF, "", options(0, "/staff"));

export async function currentStaff(): Promise<Actor | null> {
  const token = (await cookies()).get(STAFF)?.value;
  const [actor, device] = await Promise.all([token ? readStaff(token) : null, currentDevice()]);
  return actor && device && device.id === actor.deviceId && device.tenantId === actor.tenantId ? actor : null;
}
/** On Vercel this header is set by the platform and can't be faked by the visitor. */
export const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
/** Local sample only: opens a prepared customer's cards in this browser. */
export const saveWallet = async (token: string) => (await cookies()).set(WALLET, token, options(WALLET_SECONDS));
