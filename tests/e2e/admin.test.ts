import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { confirmDialog, newPage } from "./helpers";

test("admin sets payment details, approves an owner's payment, helps a shop and pauses it", async ({ browser }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  const open = async (width = 1200) => {
    const p = await newPage(browser, { viewport: { width, height: 900 }, isMobile: false });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    return p;
  };
  const boss = await open();
  await boss.goto("/admin");
  await expect(boss).toHaveURL(/\/admin\/sign-in/);
  expect((await boss.request.get("/admin/proof/00000000-0000-4000-8000-000000000000")).status()).toBe(404);
  await boss.goto("/demo");
  await boss.getByRole("button", { name: "Open admin panel" }).click();
  await expect(boss.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();

  // Owners can't pay until Konek+ says where to send money.
  const owner = await open();
  await owner.goto("/demo");
  await owner.locator("li", { hasText: "Labada Express" }).getByRole("button", { name: "Open as owner" }).click();
  await owner.getByRole("link", { name: "Plan" }).click();
  await expect(owner.getByText(/free trial until/)).toBeVisible();
  await expect(owner.getByText("Online payment details are coming soon.")).toBeVisible();

  await boss.getByRole("link", { name: "Settings" }).click();
  await boss.getByRole("link", { name: "Payment details" }).click();
  await boss.locator("[name=gcashName]").fill("Konek Plus Test");
  await boss.locator("[name=gcashNumber]").fill("0917 000 1234");
  await boss.getByRole("button", { name: "Save payment details" }).click();
  await expect(boss.getByText(/^Saved\. Owners see/)).toBeVisible();

  await owner.reload();
  await expect(owner.getByText("0917 000 1234")).toBeVisible();
  await owner.getByRole("radio", { name: "Pro" }).check();
  await owner.getByLabel("How many months").selectOption("3");
  await expect(owner.getByTestId("amount")).toHaveText("₱2,397");
  await owner.getByLabel("Reference number").fill("1012 345 6789");
  const receipt = await sharp({ create: { width: 900, height: 1800, channels: 3, background: "#0b5fff" } }).png().toBuffer();
  await owner.getByLabel("Receipt screenshot").setInputFiles({ name: "gcash.png", mimeType: "image/png", buffer: receipt });
  await owner.getByRole("button", { name: "Send for checking" }).click();
  // The form is replaced by the waiting notice straight away.
  await expect(owner.getByRole("heading", { name: "We're checking your payment" })).toBeVisible();
  await expect(owner.getByText("Reference 1012 345 6789")).toBeVisible();
  await owner.screenshot({ path: "test-results/owner-plan.png", fullPage: true });

  await boss.getByRole("link", { name: "Overview" }).click();
  await expect(boss.getByText("1 payment waiting for you to check")).toBeVisible();
  await boss.getByRole("link", { name: "Check payments" }).click();
  const proof = await boss.request.get((await boss.getByRole("link", { name: "Open receipt" }).getAttribute("href"))!);
  expect([proof.status(), proof.headers()["content-type"], proof.headers()["cache-control"]]).toEqual([200, "image/webp", "private, no-store"]);
  await boss.screenshot({ path: "test-results/admin-payments.png", fullPage: true });
  await boss.getByRole("button", { name: "Approve ₱2,397" }).click();
  await confirmDialog(boss, "Approve ₱2,397");
  await expect(boss.getByText("Nothing to check.")).toBeVisible();

  await owner.reload();
  await expect(owner.getByRole("heading", { name: /^Pro plan until/ })).toBeVisible();
  await expect(owner.getByText("Approved")).toBeVisible();

  // Helping the shop: a logged lookup of one customer.
  await boss.getByRole("link", { name: "Shops" }).click();
  await boss.getByLabel("Search shops").fill("labada");
  await boss.getByRole("button", { name: "Search" }).click();
  await boss.getByRole("link", { name: /Labada Express/ }).click();
  await boss.waitForURL(/\/admin\/shops\/[\w-]+$/);
  await expect(boss.getByText("Paying · pro")).toBeVisible();
  const shopUrl = boss.url();
  await boss.getByRole("link", { name: "Support" }).click();
  await boss.getByLabel("Mobile number").fill("09175550102");
  await boss.locator("form", { has: boss.getByRole("button", { name: "Look up" }) }).getByLabel(/^Reason/).fill("Owner asked about a moved card");
  await boss.getByRole("button", { name: "Look up" }).click();
  await expect(boss.getByRole("status").getByText("Ana Reyes")).toBeVisible();
  await boss.getByRole("link", { name: "Log", exact: true }).click();
  await expect(boss.getByText("Looked up a customer · •••• 0102: Owner asked about a moved card")).toBeVisible();

  // Pausing: the owner is told, and new customers can't join.
  await boss.goto(shopUrl);
  await boss.getByRole("button", { name: "Pause shop" }).click();
  await boss.getByRole("dialog").getByRole("radio", { name: "Other" }).check();
  await boss.getByRole("dialog").getByLabel("Type the reason").fill("Testing a pause");
  await confirmDialog(boss, "Pause shop");
  await expect(boss.getByText("Shop paused.")).toBeVisible();
  await boss.screenshot({ path: "test-results/admin-shop.png", fullPage: true });
  await owner.goto("/dashboard");
  await expect(owner.getByRole("alert").filter({ hasText: "Konek+ has paused this shop: Testing a pause" })).toBeVisible();
  const customer = await open(412);
  await customer.goto("/demo");
  const slug = (await customer.locator("li", { hasText: "Labada Express" }).getByRole("link", { name: "Open as customer" }).getAttribute("href"))!;
  await customer.goto(slug);
  await customer.getByLabel("Name", { exact: true }).fill("Late Comer");
  await customer.getByLabel("Mobile number").fill("09175550199");
  await customer.locator("[name=privacy]").check();
  await customer.getByRole("button", { name: "Open my card" }).click();
  await expect(customer.locator(".err")).toContainText("isn't giving out new cards");
  await boss.getByRole("button", { name: "Resume shop" }).click();
  await confirmDialog(boss, "Resume shop", "Issue sorted out");
  await expect(boss.getByText("Shop resumed.")).toBeVisible();
  await owner.reload();
  await expect(owner.getByText("Konek+ has paused this shop")).toHaveCount(0);

  const phone = await open(360);
  await phone.goto("/demo");
  await phone.getByRole("button", { name: "Open admin panel" }).click();
  for (const tab of ["", "/shops", "/payments", "/settings", "/settings?tab=plans", "/settings?tab=payments", "/log", "/shops/" + boss.url().split("/").at(-1), "/shops/" + boss.url().split("/").at(-1) + "?tab=team", "/shops/" + boss.url().split("/").at(-1) + "?tab=features"]) {
    await phone.goto("/admin" + tab);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth), tab).toBeLessThanOrEqual(360);
  }
  await phone.goto("/dashboard/billing");
  expect(errors).toEqual([]);
});
