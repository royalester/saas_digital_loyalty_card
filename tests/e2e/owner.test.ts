import { expect, test } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";

test("owner sets up a shop, a customer joins and claims a reward", async ({ browser }) => {
  const errors: string[] = [];
  const open = async (width?: number) => {
    const p = await (await browser.newContext(width ? { viewport: { width, height: 900 }, isMobile: false } : {})).newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    return p;
  };
  const owner = await open(1200);
  await owner.goto("/dashboard");
  await expect(owner).toHaveURL(/sign-in/);
  await owner.goto("/demo");
  await owner.locator("li", { hasText: "Kape Kanto" }).getByRole("button", { name: "Open as owner" }).click();
  await expect(owner.getByRole("heading", { name: "Latest activity" })).toBeVisible();
  await owner.screenshot({ path: "test-results/owner-overview.png", fullPage: true });

  await owner.getByRole("link", { name: "Rewards", exact: true }).click();
  await owner.getByText("Stamps per quantity").click();
  await owner.getByLabel("What do you count?").fill("cup");
  await owner.getByRole("button", { name: "Save" }).click();
  await expect(owner.getByText("Saved. New visits use these settings.")).toBeVisible();
  await owner.getByLabel("Reward", { exact: true }).fill("Free cookie");
  await owner.getByLabel("Cost in stamps").fill("5");
  await owner.getByRole("button", { name: "Add reward" }).click();
  await expect(owner.getByText("Reward added.")).toBeVisible();
  await owner.screenshot({ path: "test-results/owner-rewards.png", fullPage: true });

  await owner.getByRole("link", { name: "Card design" }).click();
  await owner.getByText("Resibo").click();
  await owner.screenshot({ path: "test-results/owner-design.png", fullPage: true });
  await owner.getByText("Karatula").click();
  await owner.getByRole("button", { name: "Save design" }).click();
  await expect(owner.getByText(/^Saved\. Customers/)).toBeVisible();

  await owner.getByRole("link", { name: "Team" }).click();
  await owner.getByLabel("Name", { exact: true }).fill("Bea");
  await owner.getByLabel("4-digit PIN").fill("9876");
  await owner.getByRole("button", { name: "Add person" }).click();
  await expect(owner.getByText("Added.")).toBeVisible();
  await owner.getByRole("button", { name: "Connect a phone" }).click();
  const pair = await owner.getByRole("link", { name: "Connect it here" }).getAttribute("href");

  const customer = await open();
  await customer.goto("/s/kape-kanto");
  await customer.getByLabel("Pangalan").fill("Carlo");
  await customer.getByLabel("Mobile number").fill("09175550177");
  await customer.locator("[name=privacy]").check();
  await customer.getByRole("button", { name: "Kunin ang card" }).click();
  await customer.waitForURL(/\/wallet\//);

  const staff = await open();
  await staff.goto(pair!);
  await staff.getByRole("button", { name: "Connect this phone" }).click();
  await staff.getByRole("button", { name: "Bea" }).click();
  for (const d of "9876") await staff.getByRole("button", { name: d, exact: true }).click();
  await staff.getByLabel("Customer's mobile number").fill("09175550177");
  await staff.getByRole("button", { name: "Find" }).click();
  await staff.locator("[name=amount]").fill("6");
  await staff.getByRole("button", { name: "Add stamp" }).click();
  await expect(staff.getByTestId("balance")).toHaveText("6");
  await expect(customer.getByRole("button", { name: "Free cookie" })).toBeVisible({ timeout: 15_000 });
  await customer.getByRole("button", { name: "Free cookie" }).click();
  await customer.screenshot({ path: "test-results/reward.png", fullPage: true });
  await staff.getByRole("button", { name: /^Give Free cookie/ }).click();
  await expect(staff.getByTestId("balance")).toHaveText("1");

  await owner.goto("/dashboard");
  await expect(owner.getByText("claimed Free cookie")).toBeVisible();
  await owner.goto("/dashboard/customers?q=carlo");
  await expect(owner.getByText("0917 555 0177")).toBeVisible();

  await owner.getByRole("link", { name: "Team" }).click();
  await owner.locator("li", { hasText: "Bea" }).getByRole("button", { name: "Remove" }).click();
  await expect(owner.locator("li", { hasText: "Bea" })).toHaveCount(0);
  await staff.reload();
  await expect(staff.getByText("Who's at the counter?")).toBeVisible();

  // Every design prints on one A5 page with nothing cut off, and its QR code opens the shop.
  const print = await open(559);
  await print.emulateMedia({ media: "print" });
  await print.setViewportSize({ width: 559, height: 794 });
  for (const slug of ["kape-kanto", "labada-express", "salon-amihan"]) {
    await print.goto("/poster/" + slug);
    await print.evaluate(() => document.fonts.ready);
    const cut = await print.locator(".scr").evaluate((el) => [el, ...el.querySelectorAll(".sky, .pap, .bod")].filter((e) => e.scrollHeight > e.clientHeight + 10 || e.getBoundingClientRect().bottom > 796).map((e) => `${e.className} ${e.scrollHeight}/${e.clientHeight}`));
    expect(cut, slug).toEqual([]);
    const png = PNG.sync.read(await print.locator(".qr").screenshot());
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toBe(`http://localhost:3100/s/${slug}`);
    const pdf = await print.pdf({ preferCSSPageSize: true, printBackground: true, path: `test-results/poster-${slug}.pdf` });
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g), slug).toHaveLength(1);
  }
  const phone = await open(360);
  await phone.goto("/demo");
  await phone.locator("li", { hasText: "Kape Kanto" }).getByRole("button", { name: "Open as owner" }).click();
  for (const tab of ["", "/rewards", "/design", "/customers", "/team"]) {
    await phone.goto("/dashboard" + tab);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth), tab).toBeLessThanOrEqual(360);
  }
  expect(errors).toEqual([]);
});
