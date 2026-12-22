import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { systemDb } from "@/db/client";
import { platformAdmins } from "@/db/schema";
import { databaseUrl } from "@/db/url";
import { samplesAllowed } from "@/modules/tenants/samples";
import { authClient } from "./supabase";
import { readAdmin, signAdmin } from "./tokens";

const ADMIN = "konek_admin";
export const SAMPLE_ADMIN = { userId: "00000000-0000-4000-8000-00000000a001", email: "admin@sample.local" };
export type Admin = { userId: string; email: string };

async function findAdmin(userId: string): Promise<Admin | null> {
  const db = await systemDb();
  const [a] = await db.select({ userId: platformAdmins.userId, email: platformAdmins.email }).from(platformAdmins).where(eq(platformAdmins.userId, userId));
  return a ?? null;
}

/** An admin, "verify" for an admin who still owes the authenticator code, or null. */
export const currentAdmin = cache(async (): Promise<Admin | "verify" | null> => {
  const token = (await cookies()).get(ADMIN)?.value;
  if (!databaseUrl()) {
    const id = token && samplesAllowed() ? await readAdmin(token) : null;
    return id ? findAdmin(id) : null;
  }
  const supabase = await authClient();
  // getUser checks the session with Supabase, so the assurance level read from that same session can be trusted.
  const { data: { user } } = await supabase.auth.getUser();
  const admin = user ? await findAdmin(user.id) : null;
  if (!admin) return null;
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.currentLevel === "aal2" ? admin : "verify";
});

/** Every admin page and action starts here. */
export async function requireAdmin(): Promise<Admin> {
  const a = await currentAdmin();
  if (a === "verify") redirect("/admin/verify");
  return a ?? redirect("/admin/sign-in");
}

export async function signInSampleAdmin() {
  if (!samplesAllowed()) throw new Error("Not available.");
  const db = await systemDb();
  await db.insert(platformAdmins).values(SAMPLE_ADMIN).onConflictDoNothing();
  (await cookies()).set(ADMIN, await signAdmin(SAMPLE_ADMIN.userId), { httpOnly: true, sameSite: "strict", path: "/admin", maxAge: 8 * 3600 });
}
export async function signOutAdmin() {
  (await cookies()).delete({ name: ADMIN, path: "/admin" });
  if (databaseUrl()) await (await authClient()).auth.signOut({ scope: "local" });
}
