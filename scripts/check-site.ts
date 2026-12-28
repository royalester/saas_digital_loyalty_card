/** Walks through the live website as a new owner, staff member and customer, then removes everything it made. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { eq, inArray } from "drizzle-orm";
import jsQR from "jsqr";
import { PNG } from "pngjs";
process.loadEnvFile(".env.supabase.local");
const { closeDb, systemDb } = await import("../src/db/client");
const s = await import("../src/db/schema");

const base = process.argv[2] ?? "https://konekplus-loyalty.vercel.app";
const invite = readFileSync(".data/invite-code.txt", "utf8").trim();
const email = `zz-check-${Date.now()}@example.com`, password = crypto.randomUUID();
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const db = await systemDb();
const browser = await chromium.launch({ channel: "chrome" });
const ok = (t: string) => console.log("  ok  " + t);
const errors: string[] = [];
const pages: import("@playwright/test").Page[] = [];
/** Phones are 412 px wide; the owner uses a computer, so every menu item shows. Tours are switched off. */
const open = async (width = 412) => {
  const context = await browser.newContext({ baseURL: base, viewport: { width, height: 900 } });
  await context.addInitScript(() => { try { for (const r of ["customer", "staff", "owner", "admin"]) localStorage.setItem(`konek-tour-${r}`, "done"); } catch { /* no storage on blank pages */ } });
  const p = await context.newPage();
  p.setDefaultTimeout(20_000);
  pages.push(p);
  p.on("pageerror", (e) => errors.push(e.message));
  return p;
};
try {
  const settings = await (await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! } })).json();
  console.log(`  info  Supabase: public sign-up ${settings.disable_signup ? "off" : "ON"}, email confirmation ${settings.mailer_autoconfirm ? "NOT required" : "required"}`);

  const owner = await open(1280);
  await owner.goto("/dashboard/sign-up");
  const signUp = async (code: string) => {
    await owner.getByLabel("Invite code").fill(code);
    await owner.getByLabel("Email").fill(email);
    await owner.getByLabel("Password").fill(password);
    await owner.locator("[name=terms]").check();
    await owner.getByRole("button", { name: "Create account" }).click();
  };
  await signUp("WRONG-CODE");
  await expect(owner.getByText("That invite code isn't right.")).toBeVisible({ timeout: 20_000 });
  ok("a wrong invite code is refused");
  await signUp(invite);
  await owner.waitForURL(/\/dashboard\/new/);
  ok("owner account created and signed in");
  await owner.getByLabel("Shop name").fill("zz check site");
  await owner.getByRole("button", { name: "Create my shop" }).click();
  await owner.waitForURL(/\/dashboard\/team/);
  ok("shop opened");

  for (const tab of ["Home", "Rewards", "Card design", "Customers", "Team", "Plan"]) {
    await owner.getByRole("link", { name: tab, exact: true }).click();
    await expect(owner.getByRole("link", { name: tab, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(owner.getByText("couldn't find that page")).toHaveCount(0);
  }
  ok("every dashboard page opens");

  // Pictures are converted on the server, so this proves the image tool works online too.
  await owner.goto("/dashboard/design");
  const logo = await (await import("sharp")).default({ create: { width: 900, height: 600, channels: 3, background: "#0b6e4f" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  await owner.getByLabel("Logo: choose a picture").setInputFiles({ name: "logo.jpg", mimeType: "image/jpeg", buffer: logo });
  const src = await owner.getByRole("img", { name: "Current logo" }).getAttribute("src");
  const served = await owner.request.get(src!);
  const meta = await (await import("sharp")).default(await served.body()).metadata();
  assert.deepEqual([served.status(), meta.format, meta.width, meta.height, meta.exif], [200, "webp", 341, 512, undefined]);
  ok("logo uploaded, shrunk, turned upright and served");

  await owner.context().clearCookies();
  await owner.goto("/dashboard/team");
  await owner.waitForURL(/sign-in/);
  const signIn = async (pw: string) => {
    await owner.getByLabel("Email").fill(email);
    await owner.getByLabel("Password").fill(pw);
    await owner.getByRole("button", { name: /sign in/i }).click();
  };
  await signIn("not-the-password");
  await expect(owner.getByText("don't match an account")).toBeVisible({ timeout: 20_000 });
  await signIn(password);
  await owner.waitForURL(/\/dashboard$/);
  ok("signed out is locked out; wrong password refused; right one works");

  // An account made through Supabase directly, without an invite, must get nowhere.
  assert(!(await admin.auth.admin.createUser({ email: "un" + email, password, email_confirm: true })).error);
  const stranger = await open();
  await stranger.goto("/dashboard/sign-in");
  await stranger.getByLabel("Email").fill("un" + email);
  await stranger.getByLabel("Password").fill(password);
  await stranger.getByRole("button", { name: /sign in/i }).click();
  await expect(stranger.getByText("don't match an account")).toBeVisible({ timeout: 20_000 });
  await stranger.goto("/dashboard/new");
  await stranger.waitForURL(/sign-in/);
  ok("an account made without an invite is refused");

  await owner.goto("/dashboard/team");
  await owner.getByLabel("Name", { exact: true }).fill("Bea");
  await owner.getByLabel("4-digit PIN").fill("9876");
  await owner.getByRole("button", { name: "Add person" }).click();
  await expect(owner.getByText("Added.")).toBeVisible({ timeout: 20_000 });
  await owner.getByLabel("Phone name").fill("Counter phone");
  await owner.getByRole("button", { name: "Connect a phone" }).click();
  const pair = (await owner.getByRole("link", { name: "Connect it here" }).getAttribute("href"))!;
  assert(!pair.includes("localhost"), "pairing link points at localhost");

  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const userId = data.users.find((u) => u.email === email)!.id;
  const [shop] = await db.select({ slug: s.tenants.slug }).from(s.tenants).innerJoin(s.tenantUsers, eq(s.tenantUsers.tenantId, s.tenants.id)).where(eq(s.tenantUsers.userId, userId));
  await owner.goto("/poster/" + shop!.slug);
  const png = PNG.sync.read(await owner.locator(".qr").first().screenshot());
  assert.equal(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data, `${base}/s/${shop!.slug}`);
  ok("the poster QR opens the live shop page");

  const customer = await open();
  await customer.goto("/s/" + shop!.slug);
  await customer.locator("[name=name]").fill("Check");
  await customer.locator("[name=phone]").fill("09175550100");
  await customer.locator("[name=privacy]").check();
  await customer.locator("form button").last().click();
  await customer.waitForURL(/\/wallet\//);
  ok("customer joined");

  const staff = await open();
  await staff.goto(pair);
  await staff.getByRole("button", { name: "Connect this phone" }).click();
  await staff.getByRole("button", { name: "Bea" }).click();
  for (const d of "9876") await staff.getByRole("button", { name: d, exact: true }).click();
  await staff.getByRole("combobox", { name: "Find a customer" }).fill("0100");
  await expect(staff.getByRole("option", { name: /Check/ })).toContainText("0100", { timeout: 20_000 });
  await expect(staff.getByRole("option", { name: /Check/ })).not.toContainText("555");
  ok("staff search finds the customer and shows only the last 4 digits");
  await staff.getByRole("option", { name: /Check/ }).click();
  await expect(staff.getByTestId("balance")).toHaveText("0", { timeout: 20_000 });
  const t0 = performance.now();
  await staff.getByRole("button", { name: /^Add (stamp|points)$/ }).click();
  await expect(staff.getByRole("heading", { name: "Done!" })).toBeVisible({ timeout: 20_000 });
  await expect(staff.getByTestId("balance")).toHaveText("1");
  ok(`staff added a stamp in ${Math.round(performance.now() - t0)} ms`);
  await expect(customer.getByTestId("balance-live")).toContainText("1 ", { timeout: 20_000 });
  ok("the customer's card updated by itself");
  await customer.getByTestId("lang-switch").click();
  await expect(customer.locator("html")).toHaveAttribute("lang", "fil");
  await expect(customer.getByRole("link", { name: "Mga card ko" })).toBeVisible();
  await customer.getByTestId("lang-switch").click();
  await expect(customer.locator("html")).toHaveAttribute("lang", "en");
  ok("the language switch changes the card to Filipino and back");
  await owner.goto("/dashboard/customers");
  await owner.getByRole("link", { name: /Check/ }).first().click();
  await expect(owner.getByRole("heading", { name: "Check" })).toBeVisible();
  await expect(owner.getByText("0917 555 0100")).toBeVisible();
  ok("the owner's customer page opens with the full number");
  await owner.goto("/dashboard/customers");
  const [file] = await Promise.all([owner.waitForEvent("download"), owner.getByRole("link", { name: "Download CSV" }).click()]);
  assert.match(readFileSync((await file.path())!, "utf8"), /\r\nCheck,0917 555 0100,1,\d{4}-\d\d-\d\d,\d{4}-\d\d-\d\d,No\r\n$/);
  ok("customer list downloads as CSV");
  await owner.goto("/dashboard/billing");
  await expect(owner.getByRole("heading", { name: /free trial until/ })).toBeVisible();
  ok("Plan page shows the trial");

  // The admin panel: locked when signed out, and a shop owner's password doesn't open it.
  const outsider = await open();
  await outsider.goto("/admin");
  await outsider.waitForURL(/\/admin\/sign-in/);
  assert.equal((await outsider.request.get("/admin/proof/00000000-0000-4000-8000-000000000000")).status(), 404);
  await outsider.getByLabel("Email").fill(email);
  await outsider.getByLabel("Password").fill(password);
  await outsider.getByRole("button", { name: "Continue" }).click();
  await expect(outsider.getByText("don't match an admin account")).toBeVisible({ timeout: 20_000 });
  await outsider.goto("/admin/shops");
  await outsider.waitForURL(/\/admin\/sign-in/);
  ok("admin panel refuses signed-out visitors and shop owners");
  assert.deepEqual(errors, []);
} catch (e) {
  console.error("  FAILED:", e instanceof Error ? e.message.split("\n")[0] : e, errors);
  for (const [i, p] of pages.entries()) await p.screenshot({ path: `.data/site-fail-${i}.png`, fullPage: true }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  // Only the accounts with this run's own email addresses, and what belongs to them.
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === email);
  const uninvited = data.users.find((u) => u.email === "un" + email);
  if (uninvited) await admin.auth.admin.deleteUser(uninvited.id);
  if (user) {
    const shops = (await db.select({ id: s.tenantUsers.tenantId }).from(s.tenantUsers).where(eq(s.tenantUsers.userId, user.id))).map((r) => r.id);
    if (shops.length) {
      const wallets = (await db.select({ id: s.memberships.walletId }).from(s.memberships).where(inArray(s.memberships.tenantId, shops))).map((r) => r.id).filter((x) => x !== null);
      await db.delete(s.tenants).where(inArray(s.tenants.id, shops));
      if (wallets.length) await db.delete(s.wallets).where(inArray(s.wallets.id, wallets));
    }
    const { error } = await admin.auth.admin.deleteUser(user.id);
    console.log(error ? "  account NOT removed: " + error.message : "  test account and shop removed");
  }
  console.log("  shops now in the database:", await db.$count(s.tenants), "| owner accounts:", (await admin.auth.admin.listUsers({ perPage: 1000 })).data.users.length);
  await closeDb();
}
