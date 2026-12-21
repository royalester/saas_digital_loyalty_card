import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";

const shops = () => JSON.parse(readFileSync("./.data/e2e.json", "utf8")) as Record<string, { slug: string; pair: string }>;
const shot = (p: Page, name: string) => p.screenshot({ path: `test-results/${name}.png`, fullPage: true });
const pin = async (p: Page, digits: string) => { for (const d of digits) await p.getByRole("button", { name: d, exact: true }).click(); };

for (const c of [
  { shop: "cafe", phone: "09175550101", input: null, after: 1, name: "Pangalan", submit: "Kunin ang card" },
  { shop: "laundry", phone: "09175550102", input: "24", after: 3, name: "Name", submit: "Open my card" },
  { shop: "salon", phone: "09175550103", input: "500", after: 10, name: "Name", submit: "Get my card" },
]) {
  test(`${c.shop}: join, earn, live update, undo, move card`, async ({ browser }) => {
    const { slug, pair } = shops()[c.shop]!;
    const customer = await (await browser.newContext()).newPage();
    const errors: string[] = [];
    customer.on("pageerror", (e) => errors.push(e.message));

    await customer.goto(`/s/${slug}`);
    await shot(customer, `${c.shop}-join`);
    await customer.getByLabel(c.name, { exact: true }).fill("Ana Reyes");
    await customer.getByLabel("Mobile number").fill(c.phone);
    await customer.locator("[name=privacy]").check();
    await customer.getByRole("button", { name: c.submit }).click();
    await customer.waitForURL(/\/wallet\//);

    const staff = await (await browser.newContext()).newPage();
    staff.on("pageerror", (e) => errors.push(e.message));
    await staff.goto(pair);
    await staff.getByRole("button", { name: "Connect this phone" }).click();
    await staff.getByRole("button", { name: "Max" }).click();
    await pin(staff, "2222");
    await staff.getByLabel("Customer's mobile number").fill(c.phone);
    await staff.getByRole("button", { name: "Find" }).click();
    await expect(staff.getByTestId("balance")).toHaveText("0");
    if (c.input) await staff.locator("[name=amount]").fill(c.input);
    await staff.getByRole("button", { name: /^Add (stamp|points)$/ }).click();
    await expect(staff.getByTestId("balance")).toHaveText(String(c.after));
    await shot(staff, `${c.shop}-staff`);

    // The customer's open card updates by itself.
    await expect(customer.locator("[aria-live=polite]")).toContainText(`${c.after} `, { timeout: 15_000 });
    await customer.waitForTimeout(1200);
    await shot(customer, `${c.shop}-card`);
    expect(await customer.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    // The code a camera would see decodes to a valid card code.
    const png = PNG.sync.read(await customer.locator(".qr").screenshot());
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toMatch(/^[\w-]{48}$/);

    // Someone else typing the same number gets nothing.
    const other = await (await browser.newContext()).newPage();
    await other.goto(`/s/${slug}`);
    await other.getByLabel(c.name, { exact: true }).fill("X");
    await other.getByLabel("Mobile number").fill(c.phone);
    await other.locator("[name=privacy]").check();
    await other.getByRole("button", { name: c.submit }).click();
    await expect(other.locator(".err")).toContainText("already has a card");
    await other.goto(customer.url());
    await expect(other.getByRole("heading")).toContainText("couldn't find");

    staff.on("dialog", (d) => d.accept("typed it wrong"));
    await staff.getByText("Fix or move card").click();
    await staff.getByRole("button", { name: "Undo" }).click();
    await expect(staff.getByTestId("balance")).toHaveText("0");

    // Staff move the card to a new phone, and the old phone loses it.
    if (!(await staff.locator("details").getAttribute("open").then((v) => v !== null))) await staff.getByText("Fix or move card").click();
    const sent = staff.waitForResponse((r) => r.request().method() === "POST");
    await staff.getByRole("button", { name: "Move card to a new phone" }).click();
    const path = /\/s\/[\w-]+\/recover\?code=[\w-]+/.exec(await (await sent).text())![0];
    await expect(staff.getByRole("img", { name: "Card transfer code" })).toBeVisible();
    await other.goto(path);
    await other.getByRole("button", { name: "Move my card" }).click();
    await other.waitForURL(/\/wallet\//);
    await customer.goto(customer.url());
    await expect(customer.getByRole("heading")).toContainText("couldn't find");
    expect(errors).toEqual([]);
  });
}
