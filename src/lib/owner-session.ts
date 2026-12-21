import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { systemDb } from "@/db/client";
import { tenantUsers } from "@/db/schema";
import { shopsOf, type Owner } from "@/modules/owners/service";
import { samplesAllowed } from "@/modules/tenants/samples";
import { readOwner, signOwner } from "./tokens";

const OWNER = "konek_owner";

/** Who is signed in. Local sample shops use a signed cookie; Supabase Auth plugs in here for real owners. */
async function currentUserId(): Promise<string | null> {
  // Read the cookie first: it tells Next.js to run this on every request instead of saving one result at build time.
  const token = (await cookies()).get(OWNER)?.value;
  return token && samplesAllowed() ? readOwner(token) : null;
}
export async function signInSampleOwner(tenantId: string) {
  if (!samplesAllowed()) throw new Error("Not available.");
  const db = await systemDb();
  const [u] = await db.select().from(tenantUsers).where(eq(tenantUsers.tenantId, tenantId));
  (await cookies()).set(OWNER, await signOwner(u!.userId), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 12 * 3600 });
}
export const signOutOwner = async () => { (await cookies()).delete(OWNER); };

export const requireOwner = cache(async (): Promise<Owner & { shop: { name: string; slug: string } }> => {
  const userId = await currentUserId();
  const [shop] = userId ? await shopsOf(userId) : [];
  if (!userId || !shop) redirect("/dashboard/sign-in");
  return { userId, tenantId: shop.id, shop };
});
