/**
 * Makes someone a Konek+ admin on the live database. Run it yourself: pnpm admin:add you@example.com
 * A new account gets a random password, shown once here. The first sign-in then sets up the authenticator app.
 */
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(".env.supabase.local");
const { closeDb, systemDb } = await import("../src/db/client");
const { platformAdmins } = await import("../src/db/schema");

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error("Usage: pnpm admin:add you@example.com");
  process.exit(1);
}
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
let userId: string | undefined, password: string | undefined;
for (let page = 1; !userId; page++) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  userId = data.users.find((u) => u.email === email)?.id;
  if (data.users.length < 1000) break;
}
if (!userId) {
  password = randomBytes(18).toString("base64url");
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  userId = data.user.id;
}
const db = await systemDb();
await db.insert(platformAdmins).values({ userId, email }).onConflictDoNothing();
await closeDb();
console.log(`\n${email} is now a Konek+ admin.`);
console.log(password ? `Password (shown only now, save it in your password manager): ${password}` : "This email already had an account, so its password is unchanged.");
console.log("Sign in at https://konekplus-loyalty.vercel.app/admin/sign-in and set up your authenticator app.\n");
