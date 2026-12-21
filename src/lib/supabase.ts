import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const need = (name: string, value: string | undefined) => {
  if (!value) throw new Error(`${name} is not set.`);
  return value;
};
export const supabaseConfig = () => [
  need("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  need("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
] as const;

/** Signs owners in and out. It has no access to Konek+ tables. */
export async function authClient() {
  const jar = await cookies();
  return createServerClient(...supabaseConfig(), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) jar.set(name, value, { ...options, httpOnly: true });
        } catch {
          // Pages can't set cookies while rendering. src/proxy.ts refreshes the session instead.
        }
      },
    },
  });
}
/** Supabase also has its own public sign-up. Only accounts our sign-up page made carry this mark, and users can't set it themselves. */
export const isInvited = (user: { app_metadata: Record<string, unknown> }) => user.app_metadata.invited === true;

/** Full access to accounts. Server only, and only for creating them. */
export const accountAdmin = () =>
  createClient(supabaseConfig()[0], need("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY), { auth: { persistSession: false, autoRefreshToken: false } });
