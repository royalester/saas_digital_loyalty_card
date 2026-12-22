import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { AppError } from "./errors";

function secret() {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 32) throw new Error("APP_SECRET must have at least 32 characters.");
  return s;
}
/** Separate key per purpose, so one kind of token can never be used as another. */
const key = (purpose: string) => createHmac("sha256", secret()).update(purpose).digest();

export const newSecret = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const hashSecret = (value: string) => createHash("sha256").update(value).digest("hex");

async function sign(purpose: string, claims: Record<string, string>, seconds: number) {
  return new SignJWT(claims).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(Math.floor(Date.now() / 1000) + seconds).sign(key(purpose));
}
async function verify(purpose: string, token: string) {
  return (await jwtVerify(token, key(purpose), { algorithms: ["HS256"] })).payload as Record<string, string>;
}

/* Card codes are packed into 48 characters, because a small QR code scans faster on low-cost phones:
   shop hint (4 bytes) + card id (16) + expiry (4) + signature (12). */
const uuidBytes = (id: string) => Buffer.from(id.replaceAll("-", ""), "hex");
const shopHint = (tenantId: string) => createHash("sha256").update(tenantId).digest().subarray(0, 4);
const cardTag = (tenantId: string, body: Buffer) => createHmac("sha256", key("card")).update(tenantId).update(body).digest().subarray(0, 12);

/** The QR refreshes while the card is open; 90 seconds covers a slow scan. */
export function signCard(tenantId: string, membershipId: string, seconds = 90): string {
  const expiry = Buffer.alloc(4);
  expiry.writeUInt32BE(Math.floor(Date.now() / 1000) + seconds);
  const body = Buffer.concat([shopHint(tenantId), uuidBytes(membershipId), expiry]);
  return Buffer.concat([body, cardTag(tenantId, body)]).toString("base64url");
}

export function readCard(token: string, tenantId: string): string {
  const raw = /^[\w-]{48}$/.test(token) ? Buffer.from(token, "base64url") : null;
  if (!raw) throw new AppError("card_unknown", "This is not a loyalty card code.");
  const body = raw.subarray(0, 24);
  if (!body.subarray(0, 4).equals(shopHint(tenantId))) throw new AppError("card_other_shop", "This card belongs to a different shop.");
  if (!timingSafeEqual(raw.subarray(24), cardTag(tenantId, body))) throw new AppError("card_unknown", "This is not a loyalty card code.");
  if (body.readUInt32BE(20) * 1000 <= Date.now()) throw new AppError("card_expired", "This code has expired. Ask the customer to open their card again.");
  return body.toString("hex", 4, 20).replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5");
}

export type StaffClaims = { tenantId: string; staffId: string; deviceId: string };
export const STAFF_SESSION_SECONDS = 12 * 3600;
export const signStaff = (s: StaffClaims) => sign("staff", s, STAFF_SESSION_SECONDS);
export async function readStaff(token: string): Promise<StaffClaims | null> {
  try {
    const { tenantId, staffId, deviceId } = await verify("staff", token);
    return tenantId && staffId && deviceId ? { tenantId, staffId, deviceId } : null;
  } catch {
    return null;
  }
}

export const signOwner = (userId: string) => sign("owner", { u: userId }, 12 * 3600);
export async function readOwner(token: string): Promise<string | null> {
  try {
    return (await verify("owner", token)).u ?? null;
  } catch {
    return null;
  }
}

/** Four digits are easy to guess from a leaked hash, so the PIN is keyed with APP_SECRET first. */
const derive = (pin: string, salt: string) =>
  new Promise<Buffer>((ok, fail) =>
    scrypt(createHmac("sha256", key("pin")).update(pin).digest(), salt, 32, (e, k) => (e ? fail(e) : ok(k))),
  );
export async function hashPin(pin: string) {
  if (!/^\d{4}$/.test(pin)) throw new AppError("pin_format", "The PIN must be 4 digits.");
  const salt = newSecret(16);
  return `${salt}.${(await derive(pin, salt)).toString("base64url")}`;
}
export async function checkPin(pin: string, stored: string) {
  const [salt = "", hash = ""] = stored.split(".");
  const a = Buffer.from(hash, "base64url");
  const b = await derive(pin, salt);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Local version only: the sample admin. Online, admins sign in through Supabase with a second step. */
export const signAdmin = (userId: string) => sign("admin", { u: userId }, 8 * 3600);
export async function readAdmin(token: string): Promise<string | null> {
  try {
    return (await verify("admin", token)).u ?? null;
  } catch {
    return null;
  }
}

/** After an owner opens a valid password-reset link: lets them set a new password for 15 minutes, even if the first try is rejected. */
export const RESET_SECONDS = 15 * 60;
export const signReset = (userId: string) => sign("reset", { u: userId }, RESET_SECONDS);
export async function readReset(token: string): Promise<string | null> {
  try {
    return (await verify("reset", token)).u ?? null;
  } catch {
    return null;
  }
}
