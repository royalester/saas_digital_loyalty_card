import { and, eq, gt, isNotNull, isNull } from "drizzle-orm";
import { systemDb, type Tx } from "@/db/client";
import { staff, staffDevices, tenants } from "@/db/schema";
import { withTenant } from "@/db/with-tenant";
import { AppError } from "@/lib/errors";
import { assertCanAddStaff } from "@/modules/billing/entitlements";
import { checkPin, hashPin, hashSecret, newSecret } from "@/lib/tokens";

export type Actor = { tenantId: string; staffId: string; deviceId: string };
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function addStaff(tenantId: string, input: { name: string; pin: string; role?: "staff" | "manager" }) {
  const pinHash = await hashPin(input.pin);
  return withTenant(tenantId, async (tx) => {
    await assertCanAddStaff(tx, tenantId);
    const [s] = await tx.insert(staff).values({ tenantId, name: input.name.trim(), role: input.role ?? "staff", pinHash }).returning({ id: staff.id });
    return s!.id;
  });
}

/** Owner creates a pairing code, shown as a QR for the shop's phone. */
export async function createPairing(tenantId: string, branchId: string, name: string) {
  const code = newSecret();
  await withTenant(tenantId, (tx) =>
    tx.insert(staffDevices).values({ tenantId, branchId, name, tokenHash: hashSecret(code), pairingExpiresAt: new Date(Date.now() + 15 * 60_000) }));
  return code;
}
/** Swaps the one-time code for a secret only this device knows. */
export async function pairDevice(code: string) {
  const db = await systemDb();
  const token = newSecret();
  const [d] = await db.update(staffDevices).set({ tokenHash: hashSecret(token), pairedAt: new Date(), pairingExpiresAt: null })
    .where(and(eq(staffDevices.tokenHash, hashSecret(code)), isNull(staffDevices.pairedAt), isNull(staffDevices.revokedAt), gt(staffDevices.pairingExpiresAt, new Date())))
    .returning();
  if (!d) throw new AppError("pairing_invalid", "This pairing code was already used or has expired.");
  return { token, tenantId: d.tenantId, deviceId: d.id };
}
export async function deviceFromToken(token: string) {
  const db = await systemDb();
  const [d] = await db.select().from(staffDevices)
    .where(and(eq(staffDevices.tokenHash, hashSecret(token)), isNull(staffDevices.revokedAt), isNotNull(staffDevices.pairedAt)));
  return d ?? null;
}
export const revokeDevice = (tenantId: string, deviceId: string) =>
  withTenant(tenantId, async (tx) => {
    await tx.update(staffDevices).set({ revokedAt: new Date() }).where(and(eq(staffDevices.tenantId, tenantId), eq(staffDevices.id, deviceId)));
  });

export const listStaff = (tenantId: string) =>
  withTenant(tenantId, (tx) => tx.select({ id: staff.id, name: staff.name, role: staff.role }).from(staff)
    .where(and(eq(staff.tenantId, tenantId), eq(staff.active, true))).orderBy(staff.name));

/** Locks after 5 wrong tries. The failed count must be saved, so errors are thrown after the commit. */
export async function verifyPin(tenantId: string, staffId: string, pin: string) {
  const result = await withTenant(tenantId, async (tx) => {
    const [s] = await tx.select().from(staff).where(and(eq(staff.tenantId, tenantId), eq(staff.id, staffId), eq(staff.active, true))).for("update");
    if (!s) return "wrong";
    if (s.lockedUntil && s.lockedUntil > new Date()) return "locked";
    if (await checkPin(pin, s.pinHash)) {
      await tx.update(staff).set({ failedAttempts: 0, lockedUntil: null }).where(eq(staff.id, s.id));
      return { id: s.id, role: s.role };
    }
    const failed = s.failedAttempts + 1;
    const lock = failed >= MAX_ATTEMPTS;
    await tx.update(staff).set({ failedAttempts: lock ? 0 : failed, lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null }).where(eq(staff.id, s.id));
    return lock ? "locked" : "wrong";
  });
  if (result === "locked") throw new AppError("pin_locked", `Too many wrong tries. Try again in ${LOCK_MINUTES} minutes.`);
  if (typeof result === "string") throw new AppError("pin_wrong", "Wrong PIN.");
  return result;
}

/** Checked on every action, so removing a person or device takes effect at once. */
export async function requireStaff(tx: Tx, actor: Actor) {
  const [row] = await tx.select({ role: staff.role, name: staff.name, branchId: staffDevices.branchId, suspendedAt: tenants.suspendedAt }).from(staff)
    .innerJoin(staffDevices, and(eq(staffDevices.tenantId, staff.tenantId), eq(staffDevices.id, actor.deviceId), isNull(staffDevices.revokedAt)))
    .innerJoin(tenants, eq(tenants.id, staff.tenantId))
    .where(and(eq(staff.tenantId, actor.tenantId), eq(staff.id, actor.staffId), eq(staff.active, true)));
  if (!row) throw new AppError("staff_signed_out", "Please sign in again.");
  if (row.suspendedAt) throw new AppError("shop_paused", "This shop is paused by Konek+. The owner can contact Konek+ to sort it out.");
  return row;
}
export async function requireManager(tx: Tx, tenantId: string, staffId: string) {
  const [s] = await tx.select({ role: staff.role }).from(staff).where(and(eq(staff.tenantId, tenantId), eq(staff.id, staffId), eq(staff.active, true)));
  if (s?.role !== "manager") throw new AppError("manager_needed", "A manager needs to approve this.");
}
