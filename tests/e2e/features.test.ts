import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { confirmDialog, newPage } from "./helpers";

test("admin controls features and prices, and an owner buys an add-on", async ({ browser }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  const open = async (width = 1200) => {
    const p = await newPage(browser, { viewport: { width, height: 900 }, isMobile: false });
    p.on("pageerror", (e) => errors.push(e.message));
    return p;
  };
  const tidy = async (p: Page, name: string) => {
    expect(await p.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(p.viewportSize()!.width);
    const { violations } = await new AxeBuilder({ page: p }).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0]?.html}`), name).toEqual([]);
    await p.screenshot({ path: `test-results/features-${name}.png`, fullPage: true });
  };
  const boss = await open();
  await boss.goto("/demo");
  await boss.getByRole("button", { name: "Open admin panel" }).click();
  await expect(boss.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
  await boss.goto("/admin/shops?q=kape");
  await boss.getByRole("link", { name: /Kape Kanto/ }).click();
  await boss.waitForURL(/\/admin\/shops\/[\w-]+$/);
  const shop = boss.url();
  await boss.goto(shop + "?tab=plan");
  await boss.getByRole("combobox", { name: "Plan" }).selectOption("starter");
  await boss.getByLabel(/^Last day/).fill(new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10));
  await boss.getByRole("checkbox").uncheck();
  await boss.getByLabel(/^Reason/).fill("Testing Starter");
  await boss.getByRole("button", { name: "Save plan" }).click();
  await expect(boss.getByText("Plan updated.")).toBeVisible();

  // Locked features say what they cost, and asking for one is remembered.
  const owner = await open(360);
  await owner.goto("/demo");
  await owner.locator("li", { hasText: "Kape Kanto" }).getByRole("button", { name: "Open as owner" }).click();
  await expect(owner.getByRole("heading", { name: "Latest activity" })).toBeVisible();
  await owner.goto("/dashboard/reviews");
  const locked = owner.getByTestId("locked-reviews");
  await expect(locked).toContainText("Included in Pro, ₱799 / month");
  await expect(locked).toContainText("₱99 / month");
  await locked.getByRole("button", { name: "I'm interested" }).click();
  await expect(locked.getByText(/^Thanks!/)).toBeVisible();
  await tidy(owner, "locked");
  await owner.goto("/dashboard/rewards");
  await expect(owner.getByTestId("locked-levels")).toBeVisible();
  await expect(owner.getByRole("button", { name: "Add level" })).toHaveCount(0);
  await owner.goto("/dashboard/customers");
  await expect(owner.getByTestId("locked-export")).toBeVisible();
  expect((await owner.request.get("/dashboard/customers/export")).status()).toBe(403);

  // Buying one add-on for the days left. A refused payment must keep the choice and the total.
  await owner.goto("/dashboard/billing");
  await owner.getByRole("radio", { name: "Add-ons only" }).check();
  await owner.getByRole("checkbox", { name: /Customer reviews/ }).check();
  const total = (await owner.getByTestId("amount").innerText()).trim();
  expect(Number(total.slice(1))).toBeGreaterThan(60);
  expect(Number(total.slice(1))).toBeLessThan(75);
  const receipt = { name: "r.png", mimeType: "image/png", buffer: await sharp({ create: { width: 300, height: 600, channels: 3, background: "#0b5fff" } }).png().toBuffer() };
  const send = async (reference: string) => {
    await owner.getByLabel("Reference number").fill(reference);
    await owner.getByLabel("Receipt screenshot").setInputFiles(receipt);
    await owner.getByRole("button", { name: "Send for checking" }).click();
  };
  await send("1012 345 6789"); // the admin test already used this receipt
  await expect(owner.getByText(/This reference number was already sent/)).toBeVisible();
  await expect(owner.getByRole("radio", { name: "Add-ons only" })).toBeChecked();
  await expect(owner.getByRole("checkbox", { name: /Customer reviews/ })).toBeChecked();
  await expect(owner.getByTestId("amount")).toHaveText(total);
  await tidy(owner, "billing");
  await send("5550 111 2222");
  await expect(owner.getByRole("heading", { name: "We're checking your payment" })).toBeVisible();

  await boss.goto("/admin/payments");
  const payment = boss.locator("li", { hasText: "5550 111 2222" }).first();
  await expect(payment).toContainText("Add-ons for their Starter plan");
  await expect(payment.getByRole("alert")).toHaveCount(0);
  await payment.getByRole("button", { name: `Approve ${total}` }).click();
  await confirmDialog(boss, `Approve ${total}`);
  await owner.goto("/dashboard/reviews");
  await expect(owner.getByTestId("locked-reviews")).toHaveCount(0);
  await expect(owner.getByRole("link", { name: /Waiting/ })).toBeVisible();

  // Turning a feature off everywhere warns first, then hides it.
  await boss.goto("/admin/settings");
  const card = boss.getByTestId("feature-reviews");
  await expect(card).toContainText("1 paying for it as an add-on");
  await expect(card).toContainText("1 shop interested");
  await card.getByText("Edit", { exact: true }).click();
  await card.getByRole("checkbox", { name: /Turned on/ }).uncheck();
  await card.getByRole("button", { name: "Save feature" }).click();
  await expect(boss.getByRole("dialog")).toContainText(/will lose Customer reviews/);
  await boss.screenshot({ path: "test-results/features-warning.png" });
  await boss.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await owner.reload();
  await expect(owner.getByRole("link", { name: /Waiting/ })).toBeVisible();
  await card.getByRole("button", { name: "Save feature" }).click();
  await confirmDialog(boss, "Save anyway");
  await expect(card.getByText("Off everywhere")).toBeVisible();
  expect((await owner.goto("/dashboard/reviews"))!.status()).toBe(404);
  await card.getByRole("checkbox", { name: /Turned on/ }).check();
  await card.getByRole("button", { name: "Save feature" }).click();
  await confirmDialog(boss, "Save anyway");
  await expect(card.getByText("On", { exact: true })).toBeVisible();
  await tidy(boss, "settings");

  // A new price and a new plan reach owners at once.
  await boss.goto("/admin/settings?tab=plans");
  const pro = boss.getByTestId("plan-pro");
  await pro.getByText("Edit", { exact: true }).click();
  await pro.getByLabel("Price per month (₱)").fill("899");
  await pro.getByRole("button", { name: "Save plan" }).click();
  await expect(pro.getByText("₱899 / month")).toBeVisible();
  await boss.getByText("Add a plan").click();
  const add = boss.locator("details", { hasText: "Add a plan" }).last();
  await add.getByLabel("Plan name").fill("Growth");
  await add.getByLabel("Price per month (₱)").fill("599");
  await add.getByRole("checkbox", { name: "Customer list download" }).check();
  await add.getByRole("button", { name: "Create plan" }).click();
  await expect(boss.getByTestId("plan-growth")).toContainText("₱599 / month");
  await tidy(boss, "plans");
  await owner.goto("/dashboard/billing");
  await expect(owner.getByRole("radio", { name: "Growth" })).toBeVisible();
  await expect(owner.getByText("₱899")).toBeVisible();

  // One shop can be given a feature its plan leaves out.
  await boss.goto(shop + "?tab=features");
  const row = boss.getByTestId("shop-feature-export");
  await row.getByText("Change", { exact: true }).click();
  await row.getByLabel("For this shop").selectOption("on");
  await row.getByLabel(/^Reason/).fill("Helping them move");
  await row.getByRole("button", { name: "Save for this shop" }).click();
  await expect(row.getByText("On, set by you")).toBeVisible();
  await tidy(boss, "shop");
  await owner.goto("/dashboard/customers");
  await expect(owner.getByRole("link", { name: "Download CSV" })).toBeVisible();
  const phone = await open(360);
  await phone.context().addCookies(await boss.context().cookies());
  for (const path of ["/admin/settings", "/admin/settings?tab=plans", shop + "?tab=features", "/admin/log?group=features"]) {
    await phone.goto(path);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
  }
  expect(errors).toEqual([]);
});
