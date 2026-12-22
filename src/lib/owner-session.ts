import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { systemDb } from "@/db/client";
import { tenantUsers } from "@/db/schema";
import { databaseUrl } from "@/db/url";
import { shopsOf, type Owner } from "@/modules/owners/service";
import { samplesAllowed } from "@/modules/tenants/samples";
import { authClient, isInvited } from "./supabase";
import { readOwner, signOwner } from "./tokens";

const OWNER = "konek_owner";

/** Who is signed in: a Supabase account online, or a sample shop's owner on the local database. */
const currentUserId = cache(async (): Promise<string | null> => {
  // Read cookies first: it tells Next.js to run this on every request instead of saving one result at build time.
  const token = (await cookies()).get(OWNER)?.value;
  if (databaseUrl()) {
    const { user } = (await (await authClient()).auth.getUser()).data;
    return user && isInvited(user) ? user.id : null;
  }
  return token && samplesAllowed() ? readOwner(token) : null;
});
export async function signInSampleOwner(tenantId: string) {
  if (!samplesAllowed()) throw new Error("Not available.");
  const db = await systemDb();
  const [u] = await db.select().from(tenantUsers).where(eq(tenantUsers.tenantId, tenantId));
  (await cookies()).set(OWNER, await signOwner(u!.userId), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 12 * 3600 });
}
export async function signOutOwner() {
  (await cookies()).delete(OWNER);
  if (databaseUrl()) await (await authClient()).auth.signOut({ scope: "local" });
}

/** Signed in, but may not have a shop yet. */
export async function requireUser(): Promise<string> {
  return (await currentUserId()) ?? redirect("/dashboard/sign-in");
}
export const requireOwner = cache(async (): Promise<Owner & { shop: { name: string; slug: string; suspendedAt: Date | null; suspendReason: string | null } }> => {
  const userId = await requireUser();
  const [shop] = await shopsOf(userId);
  if (!shop) redirect("/dashboard/new");
  return { userId, tenantId: shop.id, shop };
});
