import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { confirmDialog, findAtCounter, newPage, pin } from "./helpers";

test("laundry: rewards at the 5th and 10th visit, reminders and shop details", async ({ browser }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  const open = async (width: number) => {
    const p = await newPage(browser, width > 500 ? { viewport: { width, height: 900 }, isMobile: false, hasTouch: false } : { viewport: { width, height: 800 } });
    p.setDefaultTimeout(10_000);
    p.on("pageerror", (e) => errors.push(`${p.url()}: ${e.message}`));
    return p;
  };
  const tidy = async (p: Page, name: string) => {
    await expect(p).toHaveTitle(/\S/);
    expect(await p.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(p.viewportSize()!.width);
    const { violations } = await new AxeBuilder({ page: p }).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0]?.html}`), name).toEqual([]);
    await p.screenshot({ path: `test-results/laundry-${name}.png`, fullPage: true });
  };
  const owner = await open(1200);
  await owner.goto("/demo");
  await owner.locator("li", { hasText: "Labada Express" }).getByRole("button", { name: "Open as owner" }).click();
  await owner.waitForURL(/\/dashboard$/);

  // The owner sets the 5th and 10th visit.
  await expect(owner.getByTestId("home-reminders")).toContainText("1 customer to remind");
  await owner.getByRole("link", { name: "Rewards", exact: true }).click();
  await owner.getByText("Stamps per visit").first().click();
  await owner.getByRole("radio", { name: /Rewards along the way/ }).check();
  await owner.getByRole("button", { name: "Save", exact: true }).click();
  await expect(owner.getByText("Saved. New visits use these settings.")).toBeVisible();
  await owner.getByText("Edit", { exact: true }).first().click();
  const edit = owner.locator("details[open] form");
  await edit.getByLabel("Reward").fill("Free wash and dry");
  await edit.getByLabel("Given at which stamp?").fill("5");
  await edit.getByRole("button", { name: "Save reward" }).click();
  await expect(owner.locator("li", { hasText: "Free wash and dry" })).toContainText("At stamp 5");
  const add = owner.locator("form", { has: owner.getByRole("button", { name: "Add reward" }) });
  await add.getByLabel("Reward").fill("Free conditioner");
  await add.getByLabel("Given at which stamp?").fill("10");
  await add.getByRole("button", { name: "Add reward" }).click();
  await expect(owner.locator("li", { hasText: "Free conditioner" })).toContainText("The card starts again after this");
  await expect(owner.locator("li", { hasText: "Free wash and dry" })).toContainText("Keeps the stamps");
  await tidy(owner, "rewards");

  // Prices, hours and contacts.
  await owner.getByRole("link", { name: "Shop details" }).click();
  for (const [name, price] of [["Wash and dry", "₱180 per 8 kg"], ["Comforter", "₱250 each"]]) {
    await owner.getByRole("button", { name: "Add a service" }).click();
    const row = owner.getByTestId("service-row").last();
    await row.getByLabel("Service", { exact: true }).fill(name!);
    await row.getByLabel("Price", { exact: true }).fill(price!);
  }
  for (const d of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]) await owner.getByRole("checkbox", { name: d }).check();
  await owner.getByLabel("Monday, opens").fill("00:00");
  await owner.getByLabel("Monday, closes").fill("00:00");
  await owner.getByRole("button", { name: "Use Monday's hours for every open day" }).click();
  await owner.getByLabel("Phone number").fill("0917 555 0500");
  await owner.getByLabel("Facebook page or website").fill("javascript:alert(1)");
  await owner.getByRole("button", { name: "Save shop details" }).click();
  await expect(owner.getByText("The Facebook or website link doesn't look like a web address.")).toBeVisible();
  await expect(owner.getByTestId("service-row")).toHaveCount(2); // a refused save keeps what was typed
  await owner.getByLabel("Facebook page or website").fill("facebook.com/labadaexpress");
  await owner.getByLabel("Address", { exact: true }).fill("12 Rizal St, Quezon City");
  await owner.getByRole("button", { name: "Save shop details" }).click();
  await expect(owner.getByText("Saved. Customers see it now.")).toBeVisible();
  await tidy(owner, "details-form");

  // A new customer sees them before joining, and on their card.
  const customer = await open(360);
  await customer.goto("/s/labada-express");
  const info = customer.getByTestId("shop-details");
  await expect(info).toContainText("₱180 per 8 kg");
  await expect(info).toContainText("Open now");
  await expect(info.getByRole("link", { name: /0917 555 0500/ })).toHaveAttribute("href", "tel:09175550500");
  await expect(info.getByRole("link", { name: /labadaexpress/ })).toHaveAttribute("href", "https://facebook.com/labadaexpress");
  await tidy(customer, "join");
  await customer.getByLabel("Name", { exact: true }).fill("Lito Labandero");
  await customer.getByLabel("Mobile number").fill("09175550401");
  await customer.locator("[name=privacy]").check();
  await customer.getByRole("button", { name: "Open my card" }).click();
  await customer.waitForURL(/\/wallet\//);
  await customer.getByRole("button", { name: "Got it" }).click();
  await expect(info).toContainText("Comforter");
  await expect(customer.getByTestId("away-note")).toHaveCount(0);

  // At the counter: 5 visits, the first reward, 5 more, the last reward.
  const staff = await open(412);
  await staff.goto("/demo");
  await staff.locator("li", { hasText: "Labada Express" }).getByRole("button", { name: "Open as staff" }).click();
  await staff.getByRole("button", { name: "Connect this phone" }).click();
  await staff.getByRole("button", { name: /^Max/ }).click();
  await pin(staff, "2222");
  await findAtCounter(staff, "0401", "Lito Labandero");
  const visits = async (from: number, to: number) => { for (let i = from; i <= to; i++) {
    await staff.getByRole("button", { name: "Add stamp" }).click();
    await expect(staff.getByRole("heading", { name: "Done!" })).toBeVisible();
    await expect(staff.getByTestId("balance")).toHaveText(String(i));
    await staff.getByRole("button", { name: "Back to Lito Labandero" }).click();
  } };
  const give = async (name: string, says: string, left: string) => {
    await staff.getByRole("button", { name: `Give ${name}` }).click();
    await expect(staff.getByRole("dialog")).toContainText(says);
    await confirmDialog(staff, `Give ${name}`);
    await expect(staff.getByTestId("balance")).toHaveText(left);
    await staff.getByRole("button", { name: "Back to Lito Labandero" }).click();
  };
  await visits(1, 5);
  await expect(customer.getByRole("button", { name: "Show to staff: Free wash and dry" })).toBeVisible({ timeout: 15_000 });
  await expect(customer.getByText("You can rate the shop after your first visit.")).toHaveCount(0);
  await tidy(customer, "card-5");
  await give("Free wash and dry", "The stamps stay on the card.", "5");
  await expect(staff.getByRole("button", { name: /^Give / })).toHaveCount(0);
  await expect(customer.getByText("It comes back when your card starts again.")).toBeVisible({ timeout: 15_000 });
  await visits(6, 10);
  await expect(customer.getByRole("button", { name: "Show to staff: Free conditioner" })).toBeVisible({ timeout: 15_000 });
  await tidy(customer, "card-10");
  await give("Free conditioner", "starts the card again", "0");
  await expect(customer.getByText("It comes back when your card starts again.")).toHaveCount(0, { timeout: 15_000 });

  // Nena has been away 16 days: a note on her card, and a ready text for the owner.
  await staff.goto("/staff");
  await findAtCounter(staff, "nena", "Nena Tahimik");
  await staff.getByText("Fix a mistake or move card").click();
  await staff.getByRole("button", { name: "Move card to a new phone" }).click();
  const sent = staff.waitForResponse((r) => r.request().method() === "POST");
  await confirmDialog(staff, "Yes, it's them");
  const nena = await open(360);
  await nena.goto(/\/s\/[\w-]+\/recover\?code=[\w-]+/.exec(await (await sent).text())![0]);
  await nena.getByRole("button", { name: "Move my card" }).click();
  await nena.waitForURL(/\/wallet\//);
  await expect(nena.getByTestId("away-note")).toContainText("It's been 16 days since your last visit to Labada Express.");
  await owner.getByRole("link", { name: "Reminders", exact: true }).click();
  await owner.getByLabel("Message").fill("Hi {name}, laundry day na sa {shop}!");
  await owner.getByRole("button", { name: "Save reminders" }).click();
  await expect(owner.getByText("Reminders saved.")).toBeVisible();
  await owner.reload();
  const text = owner.getByRole("link", { name: "Text Nena Tahimik" });
  expect(decodeURIComponent((await text.getAttribute("href"))!)).toBe("sms:+639175550400?body=Hi Nena, laundry day na sa Labada Express!");
  await tidy(owner, "reminders");
  await text.evaluate((a) => a.addEventListener("click", (e) => e.preventDefault())); // don't open a real texting app
  await text.click();
  await expect(owner.getByTestId("due-list")).toContainText("Reminded");
  await owner.reload();
  await expect(owner.getByText("Nobody needs a reminder right now.")).toBeVisible();

  // The admin's switches: off for everyone hides all three; on again brings everything back.
  const boss = await open(1200);
  await boss.goto("/demo");
  await boss.getByRole("button", { name: "Open admin panel" }).click();
  await boss.waitForURL(/\/admin$/);
  const turn = async (on: boolean) => { for (const f of ["along", "reminders", "details"]) {
    await boss.goto("/admin/settings");
    const card = boss.getByTestId(`feature-${f}`);
    await card.getByText("Edit", { exact: true }).click();
    await card.getByRole("checkbox", { name: /Turned on/ }).setChecked(on);
    await card.getByRole("button", { name: "Save feature" }).click();
    await confirmDialog(boss, "Save anyway");
    await expect(card.getByText(on ? "On" : "Off everywhere", { exact: true })).toBeVisible();
  } };
  await turn(false);
  await tidy(boss, "admin-off");
  await owner.goto("/dashboard/rewards");
  await expect(owner.getByRole("radio", { name: /Rewards along the way/ })).toHaveCount(0);
  for (const name of ["Shop details", "Reminders"]) await expect(owner.getByRole("link", { name, exact: true })).toHaveCount(0);
  for (const path of ["details", "reminders"]) expect((await owner.goto(`/dashboard/${path}`))!.status(), path).toBe(404);
  await customer.reload();
  await expect(customer.getByTestId("card-privacy")).toBeVisible();
  await expect(info).toHaveCount(0);
  await turn(true);
  await customer.reload();
  await expect(info).toContainText("₱180 per 8 kg");
  await owner.goto("/dashboard/rewards");
  await expect(owner.getByRole("radio", { name: /Rewards along the way/ })).toBeChecked();
  const phone = await open(320);
  await phone.context().addCookies(await owner.context().cookies());
  for (const path of ["rewards", "details", "reminders"]) { await phone.goto(`/dashboard/${path}`); await tidy(phone, `phone-${path}`); }
  expect(errors).toEqual([]);
});
